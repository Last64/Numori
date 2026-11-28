"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { DiscordMark, GoogleMark } from "@/components/BrandMarks";
import { LogoMark } from "@/components/Logo";
import { api } from "@/lib/api";
import { LEGAL } from "@/lib/legal";

const ERRORS: Record<string, string> = {
  invitation: "Ce compte n'a pas été invité. Demande une invitation au propriétaire de l'espace.",
  email: "Ce compte n'a pas d'adresse e-mail vérifiée. Vérifie-la chez Google ou Discord, ou utilise un autre compte.",
  annule: "Connexion annulée.",
  trop: "Trop de nouveaux espaces créés depuis cette connexion. Réessaie dans une heure.",
  expire: "La connexion a pris trop de temps, recommence.",
  service: "Ce service de connexion ne répond pas ou n'est pas configuré.",
  session: "Connecte-toi d'abord.",
};

export type Providers = { google: boolean; discord: boolean; sitePassword: boolean };

/** Les moyens de connexion arrivent du serveur avec la page : les boutons sont là dès l’affichage, rien ne bouge */
export default function LoginForm({ providers }: { providers: Providers }) {
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [sitePassword, setSitePassword] = useState("");
  const [showSite, setShowSite] = useState(false);
  const [error, setError] = useState<string | null>(ERRORS[params.get("erreur") ?? ""] ?? null);
  const [loading, setLoading] = useState(false);
  // double authentification : après le mot de passe, le code à 6 chiffres de l'appli
  const [needCode, setNeedCode] = useState(false);
  const [code, setCode] = useState("");

  async function submit(path: string, json: Record<string, string>) {
    setLoading(true);
    setError(null);
    try {
      await api(path, { method: "POST", json });
      window.location.href = "/planning";
    } catch (err) {
      const askCode = !!(err as { data?: { totp?: boolean } }).data?.totp;
      // première demande du code : pas un échec, le champ apparaît simplement ; un mauvais code, lui, s'affiche en erreur
      setError(askCode && !needCode ? null : (err as Error).message);
      if (askCode) setNeedCode(true);
      setCode("");
      setLoading(false);
    }
  }

  const oauth = providers.google || providers.discord;

  return (
    <main className="flex flex-1 items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <Link href="/" prefetch={false} className="mb-6 inline-flex text-sm text-gray-500 transition hover:text-white">
          Retour à l&apos;accueil
        </Link>
        <div className="card space-y-5 p-7">
          <div>
            <LogoMark className="h-10 w-10" />
            <h1 className="mt-5 font-display text-2xl font-semibold">Connexion</h1>
            <p className="mt-1 text-sm text-gray-400">
              {oauth ? "Pas encore de compte ? Continue avec Google ou Discord : ton espace de club est créé tout de suite." : "Connecte-toi à ton espace."}
            </p>
          </div>

          {error && <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</p>}

          {oauth && (
            <>
              <div className="space-y-2">
                {providers.google && (
                  <a href="/api/auth/google/start" className="btn-ghost w-full py-2.5">
                    <GoogleMark className="h-4 w-4" /> Continuer avec Google
                  </a>
                )}
                {providers.discord && (
                  <a href="/api/auth/discord/start" className="btn-ghost w-full py-2.5">
                    <DiscordMark className="h-4 w-4" /> Continuer avec Discord
                  </a>
                )}
                <p className="text-center text-xs text-muted">
                  En continuant, tu acceptes les{" "}
                  <a href="/conditions" className="underline hover:text-foreground">
                    conditions d&apos;utilisation
                  </a>{" "}
                  et la{" "}
                  <a href="/confidentialite" className="underline hover:text-foreground">
                    politique de confidentialité
                  </a>
                  .
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs text-gray-500">
                <span className="h-px flex-1 bg-line" /> ou <span className="h-px flex-1 bg-line" />
              </div>
            </>
          )}

          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              submit("/api/auth/password", needCode ? { email, password, code } : { email, password });
            }}
          >
            <div>
              <label className="label" htmlFor="email">
                E-mail
              </label>
              <input id="email" type="email" className="input py-2.5" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
            </div>
            <div>
              <label className="label" htmlFor="password">
                Mot de passe
              </label>
              <input id="password" type="password" className="input py-2.5" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
            </div>
            {needCode && (
              <div>
                <label className="label" htmlFor="code">
                  Code de l&apos;appli d&apos;authentification
                </label>
                <input
                  id="code"
                  className="input py-2.5 font-mono tracking-widest"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={7}
                  autoFocus
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/[^\d ]/g, ""))}
                  required
                />
                <p className="mt-1 text-xs text-gray-500">Téléphone perdu ? Demande au propriétaire du club un lien pour changer de mot de passe : il retire aussi le code.</p>
              </div>
            )}
            <button className="btn-primary w-full py-2.5" disabled={loading || !email || !password || (needCode && code.replace(/\s/g, "").length !== 6)}>
              {loading ? "Connexion…" : "Se connecter"}
            </button>
          </form>
          <p className="text-xs text-gray-500">Le mot de passe est pour le staff invité : il se choisit depuis le lien d&apos;invitation.</p>
          <details className="text-xs text-gray-500">
            <summary className="cursor-pointer text-gray-400 hover:text-foreground">Mot de passe oublié ?</summary>
            <p className="mt-2 leading-relaxed">
              Demande au propriétaire du club un lien pour en choisir un nouveau : page Accès, à côté de ton nom. Tu es le
              propriétaire ? Connecte-toi avec Google ou Discord si ton compte y est relié, sinon écris à {LEGAL.contact} depuis
              l&apos;adresse de ton compte.
            </p>
          </details>
        </div>

        {providers.discord && (
          <p className="mt-4 text-center text-sm text-gray-400">
            Tu es joueur ?{" "}
            <a href="/joueur" className="text-accent hover:underline">
              Espace joueur
            </a>
          </p>
        )}

        {providers.sitePassword && (
          <div className="mt-4 text-center text-xs text-gray-500">
            {showSite ? (
              <form
                className="card mt-2 space-y-2 p-4 text-left"
                onSubmit={(e) => {
                  e.preventDefault();
                  submit("/api/auth/login", { password: sitePassword });
                }}
              >
                <label className="label" htmlFor="site-password">
                  Mot de passe du site
                </label>
                <input id="site-password" type="password" className="input" value={sitePassword} onChange={(e) => setSitePassword(e.target.value)} autoComplete="off" />
                <p>
                  C&apos;est la valeur de <code className="text-gray-400">MANAGER_PASSWORD</code> dans <code className="text-gray-400">web/.env.local</code>. Elle donne les droits du
                  propriétaire, pour inviter les premiers comptes.
                </p>
                <button className="btn-ghost w-full" disabled={loading || !sitePassword}>
                  Entrer
                </button>
              </form>
            ) : (
              <button className="hover:text-white" onClick={() => setShowSite(true)}>
                Accès de secours avec le mot de passe du site
              </button>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
