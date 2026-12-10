-- TapWash v3: security hardening + partner/customer features.
-- Safe to run once on an existing database. Every step is idempotent.

------------------------------------------------------------------------------
-- 1. Profiles: make sure name columns exist (they were added outside migrations)
------------------------------------------------------------------------------
alter table public.profiles
  add column if not exists first_name text,
  add column if not exists surname text,
  add column if not exists username text;

-- New accounts are ALWAYS customers. Roles are granted by an admin only.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_first text := nullif(trim(new.raw_user_meta_data->>'first_name'), '');
  v_last text := nullif(trim(new.raw_user_meta_data->>'surname'), '');
  v_username text := nullif(lower(trim(new.raw_user_meta_data->>'username')), '');
begin
  insert into public.profiles (id, full_name, first_name, surname, username, role)
  values (
    new.id,
    coalesce(nullif(trim(concat_ws(' ', v_first, v_last)), ''), split_part(new.email, '@', 1)),
    v_first,
    v_last,
    v_username,
    'customer'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create unique index if not exists idx_profiles_username_unique
  on public.profiles (lower(username))
  where username is not null;

-- Users may edit their own profile, but never their role or suspension.
create or replace function public.protect_profile_privileged_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- auth.uid() is null for the service role / SQL editor: allow.
  if auth.uid() is null or public.is_admin(auth.uid()) then
    return new;
  end if;

  if new.role is distinct from old.role or new.is_suspended is distinct from old.is_suspended then
    raise exception 'Only admins can change role or suspension status';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_protect_profile_privileged_columns on public.profiles;
create trigger trg_protect_profile_privileged_columns
before update on public.profiles
for each row execute procedure public.protect_profile_privileged_columns();

-- Username login: resolve a username to its email (only the email, nothing else).
create or replace function public.resolve_login_email(p_identifier text)
returns text
language sql
stable
security definer
set search_path = public, auth
as $$
  select u.email
  from public.profiles p
  join auth.users u on u.id = p.id
  where lower(p.username) = lower(trim(p_identifier))
  limit 1;
$$;

grant execute on function public.resolve_login_email(text) to anon, authenticated;

------------------------------------------------------------------------------
-- 2. Shops: opening hours, pause switch, contact number
------------------------------------------------------------------------------
alter table public.laundry_shops
  add column if not exists opening_time time not null default '07:00',
  add column if not exists closing_time time not null default '21:00',
  add column if not exists is_accepting_orders boolean not null default true,
  add column if not exists contact_phone text;

-- Owners can edit their shop, but not verification, commission, ratings or ownership.
create or replace function public.protect_shop_privileged_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or public.is_admin(auth.uid()) then
    return new;
  end if;

  if new.is_verified is distinct from old.is_verified
    or new.commission_percentage is distinct from old.commission_percentage
    or new.rating_avg is distinct from old.rating_avg
    or new.total_reviews is distinct from old.total_reviews
    or new.owner_id is distinct from old.owner_id then
    raise exception 'Only admins can change verification, commission, ratings or ownership';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_protect_shop_privileged_columns on public.laundry_shops;
create trigger trg_protect_shop_privileged_columns
before update on public.laundry_shops
for each row execute procedure public.protect_shop_privileged_columns();

-- New shops created by owners always start unverified.
create or replace function public.force_new_shop_unverified()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not public.is_admin(auth.uid()) then
    new.is_verified := false;
    new.rating_avg := 0;
    new.total_reviews := 0;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_force_new_shop_unverified on public.laundry_shops;
create trigger trg_force_new_shop_unverified
before insert on public.laundry_shops
for each row execute procedure public.force_new_shop_unverified();

------------------------------------------------------------------------------
-- 3. Orders: weight confirmation + cancellation reason
------------------------------------------------------------------------------
alter table public.orders
  add column if not exists final_weight_kg numeric(8,2),
  add column if not exists final_price numeric(10,2),
  add column if not exists weight_confirmed_at timestamptz,
  add column if not exists weight_approved_at timestamptz,
  add column if not exists cancel_reason text;

-- Delivery fee formula, shared with src/lib/delivery-quote.ts (estimateFeeAndEta).
create or replace function public.tw_delivery_fee(p_distance_km numeric)
returns numeric
language sql
immutable
as $$
  select round(39 + greatest(0.5, coalesce(p_distance_km, 0)) * 11);
$$;

create or replace function public.tw_haversine_km(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision)
returns double precision
language sql
immutable
as $$
  select 6371 * 2 * asin(sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2)
    + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)
  ));
$$;

-- Every price on a customer-created order is recomputed here from database prices.
-- Whatever the browser sent for prices, fees or status is ignored.
create or replace function public.enforce_order_pricing()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_shop record;
  v_service record;
  v_item jsonb;
  v_items jsonb := '[]'::jsonb;
  v_loads int;
  v_capacity numeric;
  v_weight numeric;
  v_base numeric;
  v_options numeric;
  v_item_subtotal numeric;
  v_subtotal numeric := 0;
  v_base_total numeric := 0;
  v_options_total numeric := 0;
  v_total_weight numeric := 0;
  v_total_loads int := 0;
  v_option_ids uuid[];
  v_distance numeric;
  v_fee numeric;
  v_tip numeric;
  v_discount numeric := 0;
  v_voucher record;
  v_raw_discount numeric;
begin
  if auth.uid() is null or public.is_admin(auth.uid()) then
    return new;
  end if;

  if new.customer_id is distinct from auth.uid() then
    raise exception 'Orders can only be placed for yourself';
  end if;

  select id, lat, lng, load_capacity_kg, is_verified, is_accepting_orders
    into v_shop
  from public.laundry_shops
  where id = new.shop_id;

  if not found or not v_shop.is_verified then
    raise exception 'This laundry shop is not available';
  end if;

  if not v_shop.is_accepting_orders then
    raise exception 'This laundry shop is not accepting orders right now';
  end if;

  if new.pickup_date < now() - interval '15 minutes' then
    raise exception 'Pickup time cannot be in the past';
  end if;

  if jsonb_typeof(new.service_snapshot->'items') <> 'array' or jsonb_array_length(new.service_snapshot->'items') = 0 then
    raise exception 'Order has no services';
  end if;

  for v_item in select * from jsonb_array_elements(new.service_snapshot->'items')
  loop
    select id, pricing_model, unit_price, load_capacity_kg
      into v_service
    from public.services
    where id = (v_item->>'serviceId')::uuid
      and shop_id = new.shop_id;

    if not found then
      raise exception 'Invalid service selected';
    end if;

    v_loads := least(20, greatest(1, coalesce((v_item->>'loads')::int, 1)));
    v_capacity := coalesce(nullif(v_service.load_capacity_kg, 0), nullif(v_shop.load_capacity_kg, 0), 8);
    v_weight := round(v_loads * v_capacity, 1);

    if v_service.pricing_model = 'per_load' then
      v_base := round(v_service.unit_price * v_loads, 2);
    else
      v_base := round(v_service.unit_price * v_weight, 2);
    end if;

    select coalesce(array_agg((o->>'id')::uuid), '{}')
      into v_option_ids
    from jsonb_array_elements(coalesce(v_item->'selectedOptions', '[]'::jsonb)) o;

    select coalesce(sum(so.price_delta * case when so.price_type = 'per_load' then v_loads else 1 end), 0)
      into v_options
    from public.service_options so
    join public.service_option_groups g on g.id = so.group_id
    where g.service_id = v_service.id
      and so.id = any(v_option_ids);

    v_item_subtotal := round(v_base + v_options, 2);
    v_subtotal := v_subtotal + v_item_subtotal;
    v_base_total := v_base_total + v_base;
    v_options_total := v_options_total + v_options;
    v_total_weight := v_total_weight + v_weight;
    v_total_loads := v_total_loads + v_loads;

    v_items := v_items || jsonb_build_array(
      v_item || jsonb_build_object('loads', v_loads, 'weightKg', v_weight, 'subtotal', v_item_subtotal)
    );
  end loop;

  -- Delivery: shop -> pickup -> drop-off, straight line x 1.3 road factor.
  if v_shop.lat is not null and new.pickup_lat is not null and new.dropoff_lat is not null then
    v_distance := round((
      public.tw_haversine_km(v_shop.lat, v_shop.lng, new.pickup_lat, new.pickup_lng)
      + public.tw_haversine_km(new.pickup_lat, new.pickup_lng, new.dropoff_lat, new.dropoff_lng)
    )::numeric * 1.3, 2);
  else
    v_distance := null;
  end if;

  v_fee := public.tw_delivery_fee(coalesce(v_distance, 1));
  v_tip := least(1000, greatest(0, coalesce(new.tip_amount, 0)));

  if new.promo_code is not null then
    select * into v_voucher from public.vouchers where code = upper(new.promo_code);
    if found
      and v_voucher.is_active
      and (v_voucher.starts_at is null or v_voucher.starts_at <= now())
      and (v_voucher.ends_at is null or v_voucher.ends_at >= now())
      and v_subtotal >= v_voucher.min_order_amount then
      if v_voucher.discount_type = 'fixed' then
        v_raw_discount := v_voucher.discount_value;
      else
        v_raw_discount := v_subtotal * v_voucher.discount_value / 100;
      end if;
      v_discount := round(least(v_raw_discount, coalesce(v_voucher.max_discount_amount, v_raw_discount), v_subtotal), 2);
      new.promo_code := v_voucher.code;
    else
      new.promo_code := null;
    end if;
  end if;

  new.status := 'pending';
  new.payment_status := 'unpaid';
  new.final_weight_kg := null;
  new.final_price := null;
  new.weight_confirmed_at := null;
  new.weight_approved_at := null;
  new.weight_estimate := v_total_weight;
  new.distance_km := coalesce(v_distance, new.distance_km);
  new.delivery_fee := v_fee;
  new.tip_amount := v_tip;
  new.discount_amount := v_discount;
  new.total_price := round(v_subtotal + v_fee + v_tip - v_discount, 2);
  new.service_snapshot := jsonb_set(new.service_snapshot, '{items}', v_items);
  new.pricing_breakdown := coalesce(new.pricing_breakdown, '{}'::jsonb) || jsonb_build_object(
    'basePrice', round(v_base_total, 2),
    'optionsTotal', round(v_options_total, 2),
    'loadCount', v_total_loads,
    'subtotal', round(v_subtotal, 2),
    'deliveryFee', v_fee,
    'tipAmount', v_tip,
    'discountAmount', v_discount,
    'total', new.total_price
  );

  return new;
end;
$$;

drop trigger if exists trg_enforce_order_pricing on public.orders;
create trigger trg_enforce_order_pricing
before insert on public.orders
for each row execute procedure public.enforce_order_pricing();

-- Limits what each party can change on an existing order.
create or replace function public.guard_order_updates()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_is_owner boolean;
  v_old jsonb;
  v_new jsonb;
  v_owner_fields text[] := array['status', 'final_weight_kg', 'final_price', 'weight_confirmed_at', 'weight_approved_at', 'payment_status', 'cancel_reason'];
  v_rate numeric;
begin
  -- Final price always follows the recorded weight, whoever records it.
  if new.final_weight_kg is distinct from old.final_weight_kg then
    if new.final_weight_kg is null or new.final_weight_kg <= 0 or new.final_weight_kg > 250 then
      raise exception 'Invalid weight';
    end if;
    v_rate := coalesce((old.pricing_breakdown->>'basePrice')::numeric, 0) / nullif(old.weight_estimate, 0);
    new.final_price := round(greatest(0, old.total_price + (new.final_weight_kg - old.weight_estimate) * coalesce(v_rate, 0)), 2);
    new.weight_confirmed_at := now();
    new.weight_approved_at := null;
  end if;

  if auth.uid() is null or public.is_admin(auth.uid()) then
    return new;
  end if;

  v_is_owner := exists (
    select 1 from public.laundry_shops ls where ls.id = old.shop_id and ls.owner_id = auth.uid()
  );

  if v_is_owner then
    v_old := to_jsonb(old) - v_owner_fields;
    v_new := to_jsonb(new) - v_owner_fields;
    if v_old <> v_new then
      raise exception 'Shops can only update status, weight and payment on an order';
    end if;

    -- The shop cannot set the price or timestamps directly; they follow the weight.
    if new.final_weight_kg is not distinct from old.final_weight_kg then
      new.final_price := old.final_price;
      new.weight_confirmed_at := old.weight_confirmed_at;
      new.weight_approved_at := old.weight_approved_at;
    end if;

    if new.payment_status is distinct from old.payment_status and new.payment_status not in ('paid', 'unpaid') then
      raise exception 'Shops can only mark orders paid or unpaid';
    end if;

    return new;
  end if;

  if old.customer_id = auth.uid() then
    v_old := to_jsonb(old) - array['status', 'cancel_reason', 'weight_approved_at'];
    v_new := to_jsonb(new) - array['status', 'cancel_reason', 'weight_approved_at'];
    if v_old <> v_new then
      raise exception 'Customers can only cancel an order or approve its weight';
    end if;

    if new.status is distinct from old.status then
      if new.status <> 'cancelled' or old.status not in ('pending', 'accepted') then
        raise exception 'This order can no longer be cancelled';
      end if;
    end if;

    if new.weight_approved_at is distinct from old.weight_approved_at then
      if old.weight_confirmed_at is null or old.weight_approved_at is not null then
        raise exception 'There is no weight update to approve';
      end if;
      new.weight_approved_at := now();
    end if;

    return new;
  end if;

  raise exception 'Not allowed to update this order';
end;
$$;

drop trigger if exists trg_guard_order_updates on public.orders;
create trigger trg_guard_order_updates
before update on public.orders
for each row execute procedure public.guard_order_updates();

-- Customers may update their own orders at any status; the trigger above limits what changes.
drop policy if exists "orders_customer_cancel" on public.orders;
drop policy if exists "orders_customer_update" on public.orders;
create policy "orders_customer_update"
on public.orders
for update
using (customer_id = auth.uid())
with check (customer_id = auth.uid());

------------------------------------------------------------------------------
-- 4. Push notifications: let order parties reach each other
------------------------------------------------------------------------------
create or replace function public.get_order_push_subscriptions(p_order_id uuid, p_target text)
returns table (subscription jsonb)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_order record;
  v_target_user uuid;
begin
  select o.customer_id, ls.owner_id
    into v_order
  from public.orders o
  join public.laundry_shops ls on ls.id = o.shop_id
  where o.id = p_order_id;

  if not found then
    return;
  end if;

  if p_target = 'customer' and (auth.uid() = v_order.owner_id or public.is_admin(auth.uid())) then
    v_target_user := v_order.customer_id;
  elsif p_target = 'shop' and (auth.uid() = v_order.customer_id or public.is_admin(auth.uid())) then
    v_target_user := v_order.owner_id;
  else
    return;
  end if;

  return query
  select ps.subscription from public.push_subscriptions ps where ps.user_id = v_target_user;
end;
$$;

grant execute on function public.get_order_push_subscriptions(uuid, text) to authenticated;

------------------------------------------------------------------------------
-- 5. Reviews: keep shop ratings in sync + public review feed
------------------------------------------------------------------------------
create or replace function public.refresh_shop_rating()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_shop_id uuid;
begin
  select shop_id into v_shop_id from public.orders where id = coalesce(new.order_id, old.order_id);

  update public.laundry_shops ls
  set rating_avg = coalesce(stats.avg_rating, 0),
      total_reviews = coalesce(stats.review_count, 0)
  from (
    select round(avg(r.rating)::numeric, 2) as avg_rating, count(*)::int as review_count
    from public.reviews r
    join public.orders o on o.id = r.order_id
    where o.shop_id = v_shop_id
  ) stats
  where ls.id = v_shop_id;

  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_refresh_shop_rating on public.reviews;
create trigger trg_refresh_shop_rating
after insert or update or delete on public.reviews
for each row execute procedure public.refresh_shop_rating();

create or replace function public.get_shop_reviews(p_shop_id uuid, p_limit int default 10)
returns table (
  id uuid,
  rating int,
  comment text,
  created_at timestamptz,
  reviewer_name text,
  avatar_key text
)
language sql
stable
security definer
set search_path = public
as $$
  select
    r.id,
    r.rating,
    r.comment,
    r.created_at,
    coalesce(nullif(p.first_name, ''), split_part(p.full_name, ' ', 1), 'Customer')
      || coalesce(' ' || left(nullif(p.surname, ''), 1) || '.', '') as reviewer_name,
    p.avatar_key
  from public.reviews r
  join public.orders o on o.id = r.order_id
  join public.profiles p on p.id = o.customer_id
  where o.shop_id = p_shop_id
  order by r.created_at desc
  limit least(greatest(p_limit, 1), 50);
$$;

grant execute on function public.get_shop_reviews(uuid, int) to anon, authenticated;

-- Admins can remove abusive reviews.
drop policy if exists "reviews_admin_delete" on public.reviews;
create policy "reviews_admin_delete"
on public.reviews
for delete
using (public.is_admin(auth.uid()));

------------------------------------------------------------------------------
-- 5b. Dispatch: shop owners can see riders by name (no other profile data)
------------------------------------------------------------------------------
create or replace function public.list_dispatch_riders()
returns table (id uuid, rider_name text, phone text, is_available boolean)
language sql
stable
security definer
set search_path = public
as $$
  select r.id, p.full_name, p.phone, r.is_available
  from public.riders r
  join public.profiles p on p.id = r.profile_id
  where public.is_admin(auth.uid())
     or exists (select 1 from public.profiles me where me.id = auth.uid() and me.role = 'shop_owner')
  order by r.is_available desc, p.full_name;
$$;

grant execute on function public.list_dispatch_riders() to authenticated;

------------------------------------------------------------------------------
-- 6. Shop cover images in Supabase Storage
------------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('shop-covers', 'shop-covers', true)
on conflict (id) do nothing;

drop policy if exists "shop_covers_public_read" on storage.objects;
create policy "shop_covers_public_read"
on storage.objects
for select
using (bucket_id = 'shop-covers');

drop policy if exists "shop_covers_owner_write" on storage.objects;
create policy "shop_covers_owner_write"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'shop-covers'
  and (
    public.is_admin(auth.uid())
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'shop_owner')
  )
);

------------------------------------------------------------------------------
-- 7. Realtime for live tracking and the partner order board
------------------------------------------------------------------------------
do $$
declare
  v_table text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach v_table in array array['orders', 'deliveries', 'rider_locations', 'order_events']
    loop
      if not exists (
        select 1 from pg_publication_tables
        where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = v_table
      ) then
        execute format('alter publication supabase_realtime add table public.%I', v_table);
      end if;
    end loop;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Cebuano (Bisaya) language support
-- ---------------------------------------------------------------------------
alter table public.profiles drop constraint if exists profiles_preferred_language_check;
alter table public.profiles
  add constraint profiles_preferred_language_check
  check (preferred_language in ('en', 'ar', 'hi', 'ur', 'bn', 'tl', 'ceb', 'fa', 'ne', 'si'));

alter table public.help_articles drop constraint if exists help_articles_locale_check;
alter table public.help_articles
  add constraint help_articles_locale_check
  check (locale in ('en', 'ar', 'hi', 'ur', 'bn', 'tl', 'ceb', 'fa', 'ne', 'si'));
