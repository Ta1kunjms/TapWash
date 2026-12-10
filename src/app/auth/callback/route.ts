import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

/** Handles email links (confirm sign-up, reset password): trades the code for a session. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const next = url.searchParams.get("next") ?? "/customer";
  // Only allow relative redirects inside the app.
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/customer";

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(new URL(safeNext, url.origin));
    }
  }

  return NextResponse.redirect(new URL("/login?error=This+link+is+invalid+or+has+expired.", url.origin));
}
