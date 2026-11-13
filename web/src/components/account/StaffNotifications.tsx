"use client";

import { Bell, BellOff } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useToast } from "@/components/Toast";

const supported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const noSubscribe = () => () => {};

function keyBytes(base64: string) {
  const b64 = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

async function currentlySubscribed() {
  const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
  if (!sub) return false;
  const res = await fetch(`/api/account/push?endpoint=${encodeURIComponent(sub.endpoint)}`);
  return res.ok && (await res.json()).subscribed === true;
}

/** Notifications du staff sur cet appareil : un joueur se déclare absent, une lineup est incomplète avant un match */
export default function StaffNotifications() {
  const toast = useToast();
  const ok = useSyncExternalStore(noSubscribe, supported, () => false);
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!supported()) return;
    let live = true;
    currentlySubscribed()
      .then((v) => live && setOn(v))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  async function enable() {
    setBusy(true);
    try {
      if ((await Notification.requestPermission()) !== "granted") {
        toast("Notifications refusées par le navigateur. Tu peux les autoriser dans ses réglages.", "error");
        return;
      }
      const { publicKey } = await (await fetch("/api/account/push")).json();
      const reg = await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) }));
      const res = await fetch("/api/account/push", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ subscription: sub.toJSON() }) });
      if (!res.ok) throw new Error((await res.json()).error ?? "Erreur");
      setOn(true);
      toast("Notifications activées sur cet appareil");
    } catch (err) {
      toast(`Impossible d'activer les notifications : ${(err as Error).message}`, "error");
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    try {
      const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
      if (sub) await fetch("/api/account/push", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) });
      setOn(false);
      toast("Notifications coupées sur cet appareil", "info");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card flex flex-wrap items-center gap-3 p-4">
      <Bell className="h-5 w-5 shrink-0 text-muted" aria-hidden />
      <div className="min-w-0 flex-1 basis-60 text-sm">
        <p className="font-semibold">Notifications du staff</p>
        <p className="text-muted">
          {ok
            ? "Sur cet appareil : quand un joueur se déclare absent, et quand une lineup n'est pas complète 3 heures avant un match ou un scrim."
            : "Ce navigateur ne gère pas les notifications. Sur iPhone, ajoute d'abord Numori à l'écran d'accueil."}
        </p>
      </div>
      {ok &&
        (on ? (
          <button className="btn-ghost" onClick={disable} disabled={busy}>
            <BellOff className="h-4 w-4" aria-hidden /> Couper
          </button>
        ) : (
          <button className="btn-primary" onClick={enable} disabled={busy}>
            <Bell className="h-4 w-4" aria-hidden /> Activer
          </button>
        ))}
    </section>
  );
}
