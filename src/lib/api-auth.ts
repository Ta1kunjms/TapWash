import { createClient } from "@/lib/supabase/server";

/**
 * Map routes call paid or rate-limited services (OpenRouteService, Nominatim),
 * so only signed-in users may use them.
 */
export async function requireSignedInUser(): Promise<Response | null> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) return null;
  } catch {
    // Fall through to the 401 below.
  }
  return Response.json({ error: "Sign in to use maps" }, { status: 401 });
}
