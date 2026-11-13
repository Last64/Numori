"use client";

import { Bell, BellOff, Smartphone } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useToast } from "@/components/Toast";

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

type Env = { ios: boolean; installed: boolean; push: boolean };
let envCache: Env | null = null;
/** Ce que permet l'appareil : lu une fois dans le navigateur (rien côté serveur) */
function readEnv(): Env {
  envCache ??= {
    ios: /iphone|ipad|ipod/i.test(navigator.userAgent),
    installed: window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true,
    push: "serviceWorker" in navigator && "PushManager" in window && "Notification" in window,
  };
  return envCache;
}
const noSubscribe = () => () => {};

async function isSubscribed(token: string) {
  const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
  if (!sub) return false;
  const res = await fetch(`/api/me/push?t=${encodeURIComponent(token)}&endpoint=${encodeURIComponent(sub.endpoint)}`);
  return res.ok && (await res.json()).subscribed === true;
}

function keyBytes(base64: string) {
  const b64 = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

/**
 * Sur la page d'un joueur : installer Numori sur l'écran d'accueil et recevoir les convocations et rappels.
 * Sur iPhone, les notifications ne marchent qu'une fois l'appli ajoutée à l'écran d'accueil.
 */
export default function PhoneSetup({ token }: { token: string }) {
  const toast = useToast();
  const env = useSyncExternalStore(noSubscribe, readEnv, () => null);
  const [install, setInstall] = useState<InstallPrompt | null>(null);
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);

  // cet appareil est-il déjà abonné pour ce joueur ?
  useEffect(() => {
    if (!readEnv().push) return;
    let live = true;
    isSubscribed(token)
      .then((v) => live && setSubscribed(v))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [token]);

  // Android et ordinateur : le navigateur propose l'installation, on la garde pour le bouton
  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstall(e as InstallPrompt);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  async function enable() {
    setBusy(true);
    try {
      if ((await Notification.requestPermission()) !== "granted") {
        toast("Notifications refusées. Tu peux les autoriser dans les réglages du navigateur.", "error");
        return;
      }
      const { publicKey } = await (await fetch(`/api/me/push?t=${encodeURIComponent(token)}`)).json();
      const reg = await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) }));
      const res = await fetch("/api/me/push", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ t: token, subscription: sub.toJSON() }) });
      if (!res.ok) throw new Error((await res.json()).error ?? "Erreur");
      setSubscribed(true);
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
      if (sub) {
        await fetch("/api/me/push", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ t: token, endpoint: sub.endpoint }) });
        await sub.unsubscribe();
      }
      setSubscribed(false);
      toast("Notifications coupées sur cet appareil", "info");
    } finally {
      setBusy(false);
    }
  }

  if (!env) return null;
  const iosNeedsInstall = env.ios && !env.installed;

  return (
    <div className="card flex flex-wrap items-center gap-3 p-4">
      <Smartphone className="h-5 w-5 shrink-0 text-gray-400" aria-hidden />
      <div className="min-w-0 flex-1 basis-56 text-sm">
        <p className="font-semibold">Numori sur ton téléphone</p>
        <p className="text-gray-400">
          {iosNeedsInstall
            ? "Pour recevoir les convocations et les rappels : touche Partager, puis « Sur l'écran d'accueil », et ouvre Numori depuis l'icône."
            : subscribed
              ? "Tu reçois les convocations et les rappels sur cet appareil."
              : "Reçois une notification quand tu es convoqué et avant chaque événement."}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {install && !env.installed && (
          <button
            className="btn-ghost py-1.5"
            onClick={async () => {
              await install.prompt();
              setInstall(null);
            }}
          >
            Installer l&apos;appli
          </button>
        )}
        {env.push && !iosNeedsInstall &&
          (subscribed ? (
            <button className="btn-ghost py-1.5" onClick={disable} disabled={busy}>
              <BellOff className="h-4 w-4" aria-hidden /> Couper
            </button>
          ) : (
            <button className="rounded-md bg-accent px-3 py-1.5 text-sm font-semibold text-ink hover:bg-accent-strong disabled:opacity-60" onClick={enable} disabled={busy}>
              <Bell className="mr-1 inline h-4 w-4" aria-hidden /> Activer les notifications
            </button>
          ))}
      </div>
    </div>
  );
}
