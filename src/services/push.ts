import { createClient } from "@/lib/supabase/server";

type StoredPushSubscription = {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
};

type PushPayload = {
  title: string;
  body: string;
  orderId?: string;
};

async function getWebPush() {
  if (!process.env.WEB_PUSH_PRIVATE_KEY || !process.env.NEXT_PUBLIC_WEB_PUSH_PUBLIC_KEY) {
    return null;
  }

  const webPushModule = await import("web-push");
  webPushModule.default.setVapidDetails(
    process.env.WEB_PUSH_SUBJECT ?? "mailto:support@tapwash.app",
    process.env.NEXT_PUBLIC_WEB_PUSH_PUBLIC_KEY,
    process.env.WEB_PUSH_PRIVATE_KEY,
  );
  return webPushModule.default;
}

async function deliver(subscriptions: Array<{ subscription: unknown }>, payload: PushPayload) {
  const webPush = await getWebPush();
  if (!webPush) return;

  await Promise.all(
    subscriptions.map(async (row) => {
      const subscription = row.subscription as StoredPushSubscription;
      if (!subscription?.endpoint || !subscription?.keys?.auth || !subscription?.keys?.p256dh) {
        return;
      }

      try {
        await webPush.sendNotification(subscription, JSON.stringify(payload));
      } catch {
        // Expired or revoked subscriptions are ignored.
      }
    }),
  );
}

/**
 * Sends a push to the other party of an order. Database rules only let a user read
 * their own subscriptions, so this goes through get_order_push_subscriptions(),
 * which checks that the caller is part of the order.
 */
export async function sendOrderPush(orderId: string, target: "customer" | "shop", payload: Omit<PushPayload, "orderId">) {
  if (!process.env.WEB_PUSH_PRIVATE_KEY || !process.env.NEXT_PUBLIC_WEB_PUSH_PUBLIC_KEY) return;

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("get_order_push_subscriptions", {
      p_order_id: orderId,
      p_target: target,
    });
    if (error || !Array.isArray(data) || data.length === 0) return;
    await deliver(data as Array<{ subscription: unknown }>, { ...payload, orderId });
  } catch {
    // Push is best-effort; never block the order flow.
  }
}

export async function savePushSubscription(subscription: StoredPushSubscription) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) throw new Error("Unauthorized");

  const endpoint = String(subscription.endpoint ?? "");
  if (!endpoint) throw new Error("Invalid subscription");

  const { error } = await supabase.from("push_subscriptions").upsert(
    {
      user_id: user.id,
      endpoint,
      subscription,
    },
    { onConflict: "endpoint" },
  );

  if (error) throw error;
}
