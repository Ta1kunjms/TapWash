"use client";

import { FlaticonIcon } from "@/components/ui/flaticon-icon";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function SignOutButton({ className, compact }: { className?: string; compact?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await createClient().auth.signOut();
        router.replace("/login");
        router.refresh();
      }}
      className={cn(
        "tw-focus flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-ink-600 transition hover:bg-danger-50 hover:text-danger-700 disabled:opacity-60",
        className,
      )}
      aria-label="Sign out"
    >
      <FlaticonIcon name="sign-out-alt" />
      {compact ? null : busy ? "Signing out…" : "Sign out"}
    </button>
  );
}
