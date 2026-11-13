"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { DiscordMark, GoogleMark } from "@/components/BrandMarks";
import { LogoMark } from "@/components/Logo";
import { api } from "@/lib/api";

type Info = { email: string; role: string; existing: boolean; google: boolean; discord: boolean };

/** Accepter une invitation : avec Google, Discord, ou en choisissant un mot de passe */
export default function InvitationPage({ token }: { token: string }) {
  const [info, setInfo] = useState<Info | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch(`/api/invitations/${encodeURIComponent(token)}`)
      .then(async (r) => (r.ok ? setInfo(await r.json()) : setError((await r.json()).error ?? "Invitation introuvable")))
      .catch(() => setError("Le site ne répond pas."));
  }, [token]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) return setError("Les deux mots de passe ne sont pas identiques");
    setSaving(true);
    setError(null);
    try {
      await api(`/api/invitations/${encodeURIComponent(token)}`, { method: "POST", json: { name, password } });
      window.location.href = "/planning";
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  }

  const q = `?invite=${encodeURIComponent(token)}`;

  return (
    <main className="flex flex-1 items-center justify-center p-4">
      <div className="card w-full max-w-sm space-y-5 p-7">
        <div>
          <LogoMark className="h-10 w-10" />
          <h1 className="mt-5 font-display text-2xl font-semibold">{info?.existing ? "Nouveau mot de passe" : "Invitation"}</h1>
          {info && (
            <p className="mt-1 text-sm text-gray-400">
              {info.existing ? "Choisis un nouveau mot de passe pour " : "Tu es invité comme "}
              {!info.existing && <span className="text-gray-200">{info.role}</span>}
              {!info.existing && " avec l'adresse "}
              <span className="text-gray-200">{info.email}</span>.
            </p>
          )}
        </div>

        {error && <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</p>}
        {!info && !error && <p className="text-sm text-gray-500">Chargement…</p>}
        {!info && error && (
          <Link href="/login" className="btn-ghost w-full">
            Aller à la connexion
          </Link>
        )}

        {info && (info.google || info.discord) && (
          <>
            <div className="space-y-2">
              {info.google && (
                <a href={`/api/auth/google/start${q}`} className="btn-ghost w-full py-2.5">
                  <GoogleMark className="h-4 w-4" /> Continuer avec Google
                </a>
              )}
              {info.discord && (
                <a href={`/api/auth/discord/start${q}`} className="btn-ghost w-full py-2.5">
                  <DiscordMark className="h-4 w-4" /> Continuer avec Discord
                </a>
              )}
            </div>
            <div className="flex items-center gap-3 text-xs text-gray-500">
              <span className="h-px flex-1 bg-line" /> ou un mot de passe <span className="h-px flex-1 bg-line" />
            </div>
          </>
        )}

        {info && (
          <form className="space-y-3" onSubmit={submit}>
            {!info.existing && (
              <div>
                <label className="label" htmlFor="inv-name">
                  Nom ou pseudo
                </label>
                <input id="inv-name" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required autoComplete="nickname" />
              </div>
            )}
            <div>
              <label className="label" htmlFor="inv-pass">
                Mot de passe
              </label>
              <input id="inv-pass" type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} minLength={10} required autoComplete="new-password" />
              <p className="mt-1 text-xs text-gray-500">10 caractères au moins.</p>
            </div>
            <div>
              <label className="label" htmlFor="inv-confirm">
                Confirmation
              </label>
              <input id="inv-confirm" type="password" className="input" value={confirm} onChange={(e) => setConfirm(e.target.value)} required autoComplete="new-password" />
            </div>
            <button className="btn-primary w-full py-2.5" disabled={saving}>
              {saving ? "Enregistrement…" : info.existing ? "Enregistrer et entrer" : "Créer mon accès"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
