"use client";

import { ClipboardCopy, KeyRound, ShieldCheck, Trash2, UserPlus } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { DiscordMark, GoogleMark } from "@/components/BrandMarks";
import ClubData from "@/components/account/ClubData";
import PublicPage from "@/components/account/PublicPage";
import StaffNotifications from "@/components/account/StaffNotifications";
import { useToast } from "@/components/Toast";
import { api } from "@/lib/api";
import { ROLE_LABEL, type Invite, type PublicUser, type Role } from "@/lib/accountModel";

type Data = { me: PublicUser | null; owner: boolean; workspace: { id: number; name: string } | null; members: PublicUser[]; invites: Invite[] };

const MESSAGES: Record<string, string> = { relie: "Moyen de connexion ajouté", "deja-relie": "Ce compte est déjà relié à un autre membre" };
const date = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }) : "jamais");
const inviteUrl = (token: string) => `${window.location.origin}/invitation/${token}`;

/** Nom du club, modifiable par le propriétaire */
function ClubName({ name, editable, onSave }: { name: string; editable: boolean; onSave: (name: string) => unknown }) {
  const [value, setValue] = useState(name);
  return (
    <section className="card flex flex-wrap items-end gap-3 p-4">
      <label className="min-w-0 flex-1">
        <span className="label">Nom du club</span>
        <input className="input" value={value} maxLength={60} disabled={!editable} onChange={(e) => setValue(e.target.value)} />
      </label>
      {editable && (
        <button className="btn-ghost" disabled={!value.trim() || value.trim() === name} onClick={() => onSave(value.trim())}>
          Enregistrer
        </button>
      )}
    </section>
  );
}

/** Accès à l'espace du club : mon compte, les membres, les invitations */
export default function AccessPage() {
  const toast = useToast();
  const params = useSearchParams();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => api<Data>("/api/access").then(setData), []);
  useEffect(() => {
    api<Data>("/api/access")
      .then(setData)
      .catch((err) => setError((err as Error).message));
  }, []);
  useEffect(() => {
    const ok = params.get("ok") ?? params.get("erreur");
    if (ok && MESSAGES[ok]) toast(MESSAGES[ok], params.get("erreur") ? "error" : "success");
  }, [params, toast]);

  async function act(fn: () => Promise<unknown>, done?: string) {
    try {
      const r = await fn();
      if (done) toast(done);
      await load();
      return r;
    } catch (err) {
      toast((err as Error).message, "error");
      return null;
    }
  }

  async function copyInvite(token: string) {
    await navigator.clipboard.writeText(inviteUrl(token)).then(
      () => toast("Lien copié : envoie-le à la personne (valable 7 jours)"),
      () => toast("Copie impossible", "error"),
    );
  }

  return (
    <>
      <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 p-4 sm:p-6">
        <div>
          <h1 className="font-display text-2xl font-semibold">Accès</h1>
          <p className="text-sm text-gray-400">Qui peut entrer dans l&apos;espace de ton club, et comment. Les joueurs n&apos;ont pas besoin de compte : ils passent par le lien d&apos;équipe (fiche de l&apos;équipe, partie Discord).</p>
        </div>
        {data?.workspace && <ClubName name={data.workspace.name} editable={data.owner} onSave={(name) => act(() => api("/api/access", { method: "PATCH", json: { workspaceName: name } }), "Nom du club enregistré")} />}
        {error && <p className="text-sm text-red-400">{error}</p>}
        {!data && !error && <p className="text-sm text-gray-500">Chargement…</p>}

        {data && !data.me && (
          <p className="rounded-lg border border-amber-400/30 bg-amber-400/10 p-4 text-sm text-amber-100">
            Tu es entré avec le mot de passe du site. Invite ton adresse e-mail comme Propriétaire ci-dessous, ouvre le lien, puis connecte-toi avec Google, Discord ou un
            mot de passe.
          </p>
        )}

        {data?.me && <MyAccount me={data.me} onChange={load} />}
        {data?.me && <StaffNotifications />}

        {data && (
          <section className="card p-5">
            <h2 className="font-semibold">Membres</h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[40rem] text-sm">
                <thead>
                  <tr className="text-left text-[11px] uppercase tracking-wider text-gray-500">
                    <th className="pb-2 font-semibold">Nom</th>
                    <th className="pb-2 font-semibold">Rôle</th>
                    <th className="pb-2 font-semibold">Connexion</th>
                    <th className="pb-2 font-semibold">Dernière visite</th>
                    <th className="pb-2" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {data.members.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-4 text-gray-500">
                        Aucun compte pour l&apos;instant.
                      </td>
                    </tr>
                  )}
                  {data.members.map((m) => (
                    <tr key={m.id}>
                      <td className="py-2.5 pr-3">
                        <div className="font-medium">
                          {m.name}
                          {data.me?.id === m.id && <span className="ml-1.5 text-xs text-gray-500">(toi)</span>}
                        </div>
                        <div className="text-xs text-gray-500">{m.email}</div>
                      </td>
                      <td className="py-2.5 pr-3">
                        {data.owner ? (
                          <select
                            className="input w-auto py-1 text-sm"
                            value={m.role}
                            aria-label={`Rôle de ${m.name}`}
                            onChange={(e) => act(() => api("/api/access", { method: "PATCH", json: { userId: m.id, role: e.target.value } }), "Rôle modifié")}
                          >
                            {(Object.keys(ROLE_LABEL) as Role[]).map((r) => (
                              <option key={r} value={r}>
                                {ROLE_LABEL[r]}
                              </option>
                            ))}
                          </select>
                        ) : (
                          ROLE_LABEL[m.role]
                        )}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span className="flex items-center gap-2 text-xs text-gray-400">
                          {m.google && <GoogleMark className="h-3.5 w-3.5" />}
                          {m.discord && <DiscordMark className="h-3.5 w-3.5" />}
                          {m.has_password && <KeyRound className="h-3.5 w-3.5" aria-label="Mot de passe" />}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 text-xs text-gray-400">{date(m.last_login_at)}</td>
                      <td className="py-2.5 text-right">
                        {data.owner && data.me?.id !== m.id && (
                          <span className="inline-flex gap-1">
                            <button
                              className="rounded-md px-2 py-1 text-xs text-gray-400 hover:bg-raised hover:text-white"
                              title="Lien pour choisir un nouveau mot de passe"
                              onClick={async () => {
                                const inv = (await act(() => api<Invite>("/api/access", { method: "POST", json: { email: m.email } }))) as Invite | null;
                                if (inv) copyInvite(inv.token);
                              }}
                            >
                              Nouveau mot de passe
                            </button>
                            <button
                              className="rounded-md p-1.5 text-gray-500 hover:bg-raised hover:text-red-400"
                              aria-label={`Retirer ${m.name}`}
                              onClick={() => confirm(`Retirer l'accès de ${m.name} ?`) && act(() => api(`/api/access?user=${m.id}`, { method: "DELETE" }), "Accès retiré")}
                            >
                              <Trash2 className="h-4 w-4" aria-hidden />
                            </button>
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {data?.owner && (
          <section className="card space-y-4 p-5">
            <div>
              <h2 className="font-semibold">Inviter</h2>
              <p className="text-sm text-gray-400">
                Un lien valable 7 jours, à envoyer à la personne. Elle peut aussi entrer directement avec Google ou Discord si son adresse est la même que celle
                invitée.
              </p>
            </div>
            <InviteForm onInvite={async (email, role) => {
              const inv = (await act(() => api<Invite>("/api/access", { method: "POST", json: { email, role } }), "Invitation créée")) as Invite | null;
              if (inv) copyInvite(inv.token);
              return !!inv;
            }} />
            {data.invites.length > 0 && (
              <ul className="divide-y divide-line border-t border-line">
                {data.invites.map((i) => (
                  <li key={i.id} className="flex flex-wrap items-center gap-3 py-2.5 text-sm">
                    <span className="min-w-0 flex-1">
                      <span className="font-medium">{i.email}</span>
                      <span className="ml-2 text-xs text-gray-500">
                        {ROLE_LABEL[i.role]} · expire le {date(i.expires_at)}
                      </span>
                    </span>
                    <button className="btn-ghost py-1 text-xs" onClick={() => copyInvite(i.token)}>
                      <ClipboardCopy className="h-3.5 w-3.5" aria-hidden /> Copier le lien
                    </button>
                    <button className="text-xs text-gray-500 hover:text-red-300" onClick={() => act(() => api(`/api/access?invite=${i.id}`, { method: "DELETE" }), "Invitation annulée")}>
                      Annuler
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
        {data?.owner && data.workspace && <PublicPage />}
        {data?.owner && data.workspace && <ClubData clubName={data.workspace.name} />}
      </main>
    </>
  );
}

function InviteForm({ onInvite }: { onInvite: (email: string, role: Role) => Promise<boolean> }) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("staff");
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await onInvite(email, role)) setEmail("");
      }}
    >
      <div className="min-w-56 flex-1">
        <label className="label" htmlFor="inv-email">
          E-mail
        </label>
        <input id="inv-email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="coach@exemple.fr" required />
      </div>
      <div>
        <label className="label" htmlFor="inv-role">
          Rôle
        </label>
        <select id="inv-role" className="input w-auto" value={role} onChange={(e) => setRole(e.target.value as Role)}>
          <option value="staff">Staff (tout sauf les accès)</option>
          <option value="owner">Propriétaire</option>
        </select>
      </div>
      <button className="btn-primary" disabled={!email}>
        <UserPlus className="h-4 w-4" aria-hidden /> Inviter et copier le lien
      </button>
    </form>
  );
}

/** Mon nom et mes moyens de connexion */
function MyAccount({ me, onChange }: { me: PublicUser; onChange: () => Promise<unknown> }) {
  const toast = useToast();
  const [name, setName] = useState(me.name);
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");

  async function save(json: Record<string, unknown>, done: string, path = "/api/account") {
    try {
      await api(path, { method: path === "/api/account" ? "PATCH" : "POST", json });
      toast(done);
      await onChange();
      return true;
    } catch (err) {
      toast((err as Error).message, "error");
      return false;
    }
  }

  async function unlink(p: "google" | "discord") {
    try {
      await api(`/api/account?provider=${p}`, { method: "DELETE" });
      toast("Moyen de connexion retiré");
      await onChange();
    } catch (err) {
      toast((err as Error).message, "error");
    }
  }

  const provider = (p: "google" | "discord", linked: boolean, Mark: typeof GoogleMark, label: string) => (
    <li className="flex items-center gap-3 py-2.5">
      <Mark className="h-4 w-4" />
      <span className="flex-1">{label}</span>
      {linked ? (
        <>
          <span className="text-xs text-green-300">Relié</span>
          <button className="text-xs text-gray-500 hover:text-red-300" onClick={() => unlink(p)}>
            Retirer
          </button>
        </>
      ) : (
        <a className="btn-ghost py-1 text-xs" href={`/api/auth/${p}/start?mode=link`}>
          Relier
        </a>
      )}
    </li>
  );

  return (
    <section className="card grid gap-6 p-5 md:grid-cols-2">
      <div className="space-y-4">
        <h2 className="flex items-center gap-2 font-semibold">
          <ShieldCheck className="h-4 w-4 text-accent" aria-hidden /> Mon compte
        </h2>
        <div className="text-sm">
          <div className="text-gray-400">{me.email}</div>
          <div className="text-xs text-gray-500">{ROLE_LABEL[me.role]}</div>
        </div>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            save({ name }, "Nom enregistré");
          }}
        >
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} aria-label="Nom" maxLength={60} />
          <button className="btn-ghost" disabled={!name.trim() || name === me.name}>
            Enregistrer
          </button>
        </form>
        <ul className="divide-y divide-line border-y border-line text-sm">
          {provider("google", me.google, GoogleMark, "Google")}
          {provider("discord", me.discord, DiscordMark, "Discord")}
        </ul>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <button
            className="btn-ghost"
            onClick={async () => {
              if (!confirm("Te déconnecter de tous tes autres appareils ? Celui-ci reste connecté.")) return;
              await save({}, "Autres appareils déconnectés", "/api/account/sessions");
            }}
          >
            Se déconnecter des autres appareils
          </button>
          <span className="text-xs text-muted">Changer de mot de passe le fait aussi.</span>
        </div>
      </div>
      <div className="space-y-6">
      <form
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await save({ password, current }, me.has_password ? "Mot de passe changé" : "Mot de passe ajouté")) {
            setPassword("");
            setCurrent("");
          }
        }}
      >
        <h3 className="flex items-center gap-2 font-semibold">
          <KeyRound className="h-4 w-4 text-gray-400" aria-hidden /> {me.has_password ? "Changer de mot de passe" : "Ajouter un mot de passe"}
        </h3>
        {me.has_password && (
          <input type="password" className="input" placeholder="Mot de passe actuel" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" aria-label="Mot de passe actuel" />
        )}
        <input type="password" className="input" placeholder="Nouveau mot de passe (10 caractères au moins)" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" aria-label="Nouveau mot de passe" />
        <button className="btn-primary" disabled={password.length < 10 || (me.has_password && !current)}>
          Enregistrer
        </button>
      </form>
      <TwoFactor me={me} onChange={onChange} />
      </div>
    </section>
  );
}

/**
 * Double authentification : en plus du mot de passe, un code à 6 chiffres de l'appli du téléphone.
 * Activation en deux temps (le secret, puis un premier code pour prouver que l'appli est réglée).
 */
function TwoFactor({ me, onChange }: { me: PublicUser; onChange: () => Promise<unknown> }) {
  const toast = useToast();
  const [setup, setSetup] = useState<{ secret: string; uri: string } | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const ready = code.replace(/\s/g, "").length === 6;

  async function run(fn: () => Promise<unknown>, done: string) {
    setBusy(true);
    try {
      await fn();
      toast(done);
      setSetup(null);
      setCode("");
      await onChange();
    } catch (err) {
      toast((err as Error).message, "error");
    } finally {
      setBusy(false);
    }
  }

  async function start() {
    setBusy(true);
    try {
      setSetup(await api<{ secret: string; uri: string }>("/api/account/totp", { method: "POST", json: { action: "start" } }));
    } catch (err) {
      toast((err as Error).message, "error");
    } finally {
      setBusy(false);
    }
  }

  const codeInput = (
    <input
      className="input w-32 font-mono tracking-widest"
      inputMode="numeric"
      autoComplete="one-time-code"
      maxLength={7}
      placeholder="123456"
      aria-label="Code à 6 chiffres"
      value={code}
      onChange={(e) => setCode(e.target.value.replace(/[^\d ]/g, ""))}
    />
  );

  return (
    <div className="space-y-3 border-t border-line pt-5">
      <h3 className="flex items-center gap-2 font-semibold">
        <ShieldCheck className="h-4 w-4 text-gray-400" aria-hidden /> Double authentification
        {me.totp && <span className="text-xs font-normal text-green-300">Activée</span>}
      </h3>
      {!me.has_password ? (
        <p className="text-sm text-gray-400">
          Elle protège la connexion par mot de passe. Tu te connectes avec Google ou Discord : active-la directement chez eux.
        </p>
      ) : me.totp ? (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => api("/api/account/totp", { method: "DELETE", json: { code } }), "Double authentification désactivée");
          }}
        >
          <p className="text-sm text-gray-400">À chaque connexion par mot de passe, Numori demande aussi le code de ton appli.</p>
          <div className="flex gap-2">
            {codeInput}
            <button className="btn-ghost" disabled={busy || !ready}>
              Désactiver
            </button>
          </div>
        </form>
      ) : setup ? (
        <form
          className="space-y-3 text-sm"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => api("/api/account/totp", { method: "POST", json: { action: "enable", code } }), "Double authentification activée");
          }}
        >
          <ol className="list-decimal space-y-2 pl-5 text-gray-400">
            <li>
              Dans ton appli d&apos;authentification (Google Authenticator, Authy, 1Password…), ajoute un compte avec cette clé :
              <code className="mt-1 block select-all break-all rounded bg-sunken px-2 py-1.5 font-mono text-gray-200">{setup.secret.match(/.{1,4}/g)?.join(" ")}</code>
              <a href={setup.uri} className="mt-1 inline-block text-accent hover:underline">
                Sur ce téléphone : ouvrir dans l&apos;appli
              </a>
            </li>
            <li>Entre le code qu&apos;elle affiche :</li>
          </ol>
          <div className="flex gap-2">
            {codeInput}
            <button className="btn-primary" disabled={busy || !ready}>
              Activer
            </button>
            <button type="button" className="btn-ghost" onClick={() => setSetup(null)}>
              Annuler
            </button>
          </div>
        </form>
      ) : (
        <div className="space-y-2">
          <p className="text-sm text-gray-400">
            En plus du mot de passe, un code à 6 chiffres de ton téléphone. Quelqu&apos;un qui trouve ton mot de passe ne peut pas entrer sans lui.
          </p>
          <button type="button" className="btn-ghost" disabled={busy} onClick={start}>
            Activer
          </button>
        </div>
      )}
    </div>
  );
}
