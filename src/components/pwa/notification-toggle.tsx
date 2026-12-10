"use client";

import { enablePushNotifications, isPushSupported } from "@/components/pwa/push-subscribe";
import { Switch } from "@/components/ui/switch";
import { notify } from "@/lib/notify";
import { useEffect, useState } from "react";

/** "Turn on notifications" row. The browser permission prompt only appears from this tap. */
export function NotificationToggle({ description = "Order updates on this device" }: { description?: string }) {
  const [supported, setSupported] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const isSupported = isPushSupported();
    setSupported(isSupported);
    if (isSupported) setEnabled(Notification.permission === "granted");
  }, []);

  async function handleChange(next: boolean) {
    if (!next) {
      notify.info("To stop notifications, turn them off in your browser's site settings.");
      return;
    }
    setBusy(true);
    try {
      const ok = await enablePushNotifications({ prompt: true });
      setEnabled(ok);
      if (ok) notify.success("Notifications are on");
      else if (Notification.permission === "denied") notify.error("Notifications are blocked. Allow them in your browser settings.");
    } catch {
      notify.error("Could not turn on notifications on this device.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3.5 shadow-soft">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-ink-900">Push notifications</p>
        <p className="text-xs text-ink-500">{supported ? description : "Not available in this browser"}</p>
      </div>
      <Switch checked={enabled} onChange={handleChange} label="Push notifications" disabled={!supported || busy} />
    </div>
  );
}
