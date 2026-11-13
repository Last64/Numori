"use client";

import { useEffect } from "react";

/** Enregistre le service worker (appli installable, page hors connexion, notifications) */
export default function ServiceWorker() {
  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return null;
}
