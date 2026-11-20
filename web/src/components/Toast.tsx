"use client";

import { AlertTriangle, Check, Info, X } from "lucide-react";
import { createContext, useCallback, useContext, useState } from "react";

type ToastKind = "success" | "error" | "info";
type ToastItem = { id: number; kind: ToastKind; text: string };

const STYLE: Record<ToastKind, { icon: typeof Check; color: string }> = {
  success: { icon: Check, color: "#4fb07a" },
  error: { icon: AlertTriangle, color: "#e05a62" },
  info: { icon: Info, color: "#5b6ee1" },
};

const ToastContext = createContext<(text: string, kind?: ToastKind) => void>(() => {});

/** toast("Ticket créé") ou toast("Erreur…", "error") depuis n'importe quel composant */
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const toast = useCallback((text: string, kind: ToastKind = "success") => {
    const id = Date.now() + Math.random();
    setItems((list) => [...list.slice(-3), { id, kind, text }]);
    setTimeout(() => setItems((list) => list.filter((t) => t.id !== id)), kind === "error" ? 6000 : 3500);
  }, []);

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="pointer-events-none fixed inset-x-4 bottom-4 z-[70] flex flex-col items-end gap-2 sm:inset-x-auto sm:right-4" aria-live="polite" role="status">
        {items.map((t) => (
          <div
            key={t.id}
            className="animate-slide pointer-events-auto flex max-w-sm items-start gap-3 rounded-lg border bg-raised px-4 py-3 text-sm"
            style={{ borderColor: `color-mix(in oklab, ${STYLE[t.kind].color} 40%, var(--surface))` }}
          >
            {(() => {
              const Icon = STYLE[t.kind].icon;
              return <Icon className="mt-0.5 h-4 w-4 shrink-0" style={{ color: STYLE[t.kind].color }} aria-hidden />;
            })()}
            <span className="flex-1">{t.text}</span>
            <button onClick={() => setItems((list) => list.filter((x) => x.id !== t.id))} className="text-gray-500 hover:text-white" aria-label="Fermer">
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
