"use client";

import { useEffect } from "react";
import { reportError } from "@/lib/reportError";

/** Erreurs du navigateur hors affichage (clic, chargement…) : envoyées au journal de la page /admin */
export default function ErrorReporter() {
  useEffect(() => {
    const onError = (e: ErrorEvent) => {
      // erreurs d'extensions ou de scripts d'un autre site : sans intérêt pour nous
      if (e.filename && !e.filename.startsWith(window.location.origin)) return;
      reportError(e.message, { source: e.filename ? `${e.filename.replace(window.location.origin, "")}:${e.lineno}` : "window" });
    };
    const onRejection = (e: PromiseRejectionEvent) => reportError(e.reason instanceof Error ? e.reason.message : String(e.reason), { source: "promesse" });
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
  return null;
}
