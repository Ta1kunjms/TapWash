"use client";

import { useEffect } from "react";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let index = 0; index < rawData.length; index += 1) {
    outputArray[index] = rawData.charCodeAt(index);
  }
  return outputArray;
}

export function isPushSupported() {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    Boolean(process.env.NEXT_PUBLIC_WEB_PUSH_PUBLIC_KEY)
  );
}

/** Subscribes this browser and saves it for the signed-in user. Returns true when push is on. */
export async function enablePushNotifications(options: { prompt: boolean }): Promise<boolean> {
  if (!isPushSupported()) return false;
  if (Notification.permission === "denied") return false;

  if (Notification.permission !== "granted") {
    if (!options.prompt) return false;
    const permission = await Notification.requestPermission();
    if (permission !== "granted") return false;
  }

  const registration = await navigator.serviceWorker.ready;
  const existing = await registration.pushManager.getSubscription();
  const subscription =
    existing ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(process.env.NEXT_PUBLIC_WEB_PUSH_PUBLIC_KEY as string),
    }));

  const response = await fetch("/api/push/subscribe", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(subscription),
  });
  return response.ok;
}

/**
 * Mounted inside signed-in layouts. It never shows a permission prompt by itself:
 * it only re-saves the subscription if the user already allowed notifications.
 * The prompt comes from the "Turn on notifications" button.
 */
export function PushSubscribe() {
  useEffect(() => {
    enablePushNotifications({ prompt: false }).catch(() => null);
  }, []);

  return null;
}
