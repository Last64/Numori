// Chaque page, chargée avec une session, doit arriver dessinée par le serveur (et sans erreur de rendu).
// Garde-fou : des lignes SQLite passées telles quelles à un composant du navigateur font planter la page.
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
const B = process.env.NUMORI_URL;
const SECRET = process.env.NUMORI_SECRET;
let pass = 0, fail = 0;
// une adresse à part : les suites précédentes ont pu remplir la limite d’appels par minute de l’adresse locale
{ const IP = `192.0.2.${1 + Math.floor(Math.random() * 250)}`; const f0 = globalThis.fetch; globalThis.fetch = (u, o = {}) => f0(u, { ...o, headers: { "x-forwarded-for": IP, ...(o.headers ?? {}) } }); }
const ok = (c, m) => { c ? pass++ : fail++; console.log(c ? "OK  " : "FAIL", m); };
const db = new DatabaseSync(process.env.NUMORI_DB);
const session = (uid) => {
  const payload = `u${uid}.${Date.now() + 3600e3}`;
  return `planning_session=${payload}.${crypto.createHmac("sha256", SECRET).update(payload).digest("hex")}`;
};
const ws = Number(db.prepare("INSERT INTO workspaces (name) VALUES ('Club Pages')").run().lastInsertRowid);
const cookie = session(Number(db.prepare("INSERT INTO users (workspace_id, email, name, role) VALUES (?, ?, 'Owner', 'owner')").run(ws, `p-${ws}@tests.fr`).lastInsertRowid));
const api = async (path, method = "GET", json) => (await fetch(B + path, { method, headers: { "content-type": "application/json", origin: B, cookie }, body: json && JSON.stringify(json) })).json();

// de vraies données partout, pour que chaque page ait quelque chose à afficher
const team = await api("/api/teams", "POST", { name: "Equipe Pages", game: "Valorant", players: [{ name: "Joueur Pages" }] });
const s = new Date(Date.now() + 86400e3);
const ev = await api("/api/events", "POST", { team_id: team.id, type: "SCRIM", title: "Scrim pages", opponent: "Rival Pages", start_at: s.toISOString(), end_at: new Date(s.getTime() + 3600e3).toISOString() });
await api("/api/opponents/file", "PUT", { name: "Rival Pages", notes: "note" });
await api("/api/tournaments", "POST", { name: "Tournoi Pages", game: "valorant", format: "double", team_id: team.id, participants: ["X", "Y", "Z"] });
const link = (await api(`/api/players/${team.players[0].id}/dispo-link`)).url;
await api("/api/boards", "POST", { title: "Board Pages", game: "valorant", kind: "map", map: "Ascent", side: "ATK" });

const pages = [
  ["/planning", "Pour bien démarrer"],
  ["/equipes", "Equipe Pages"],
  ["/adversaires", "Rival Pages"],
  ["/adversaires?nom=Rival%20Pages", "Historique"],
  ["/tournois", "Tournoi Pages"],
  ["/support", "Support"],
  ["/acces", "Accès"],
  [new URL(link).pathname + new URL(link).search, "Joueur Pages"],
  [new URL(link).pathname + new URL(link).search, "Mes stats"],
  ["/scrims", "Publier un créneau"],
  ["/dispos", "Joueur Pages"],
  ["/stats", "Equipe Pages"],
  ["/strats", "Board Pages"],
  [`/matchs/${ev.id}`, "Rival Pages"],
];
for (const [path, text] of pages) {
  const res = await fetch(B + path, { headers: { cookie } });
  const html = await res.text();
  // le texte doit être dans le HTML visible, pas seulement dans les données envoyées au navigateur
  const visible = html.replace(/<script[\s\S]*?<\/script>/g, "");
  const good = res.status === 200 && visible.includes(text) && !/data-dgst=|Switched to client rendering/.test(html);
  ok(good, `${path.split("?")[0]} is rendered by the server with its data`);
  if (!good) console.log("     ", res.status, "texte:", visible.includes(text), "dans les données:", html.includes(text), "erreur:", /data-dgst=/.test(html), "chargement:", visible.includes("Chargement"));
}
// suivi d'usage : la page /admin n'existe que pour l'éditeur (NUMORI_ADMIN_EMAILS), et le journal se remplit
const playerToken = new URL(link).searchParams.get("t");
await fetch(B + "/api/usage", { method: "POST", headers: { "content-type": "application/json", origin: B, cookie }, body: JSON.stringify({ page: "planning" }) });
await fetch(B + "/api/usage", { method: "POST", headers: { "content-type": "application/json", origin: B, cookie }, body: JSON.stringify({ page: "planning" }) });
await fetch(B + "/api/usage", { method: "POST", headers: { "content-type": "application/json", origin: B }, body: JSON.stringify({ page: "page-joueur", t: playerToken }) });
await fetch(`${B}/api/me/events?t=${encodeURIComponent(playerToken)}`, { method: "PUT", headers: { "content-type": "application/json", origin: B }, body: JSON.stringify({ eventId: ev.id, status: "YES" }) });
const log = (action) => db.prepare("SELECT count(*) AS n FROM usage_log WHERE workspace_id = ? AND action = ?").get(ws, action).n;
ok(log("visit") === 2, "usage: one staff visit per page and day, plus the player page");
ok(log("answer") === 1 && log("event") >= 1, "usage: player answer and created event logged");
// la page arrive en flux : le statut est déjà parti, on vérifie qu'elle ne montre rien
const ownerHtml = await (await fetch(B + "/admin", { headers: { cookie } })).text();
ok(!/Suivi d|Qui se connecte|Clubs actifs|Club Pages/.test(ownerHtml), "usage: /admin hidden from a club owner");
const adminCookie = session(Number(db.prepare("INSERT OR IGNORE INTO users (workspace_id, email, name, role) VALUES (?, 'admin@tests.fr', 'Admin', 'staff')").run(ws).lastInsertRowid || db.prepare("SELECT id FROM users WHERE email = 'admin@tests.fr'").get().id));
const adminHtml = (await (await fetch(B + "/admin", { headers: { cookie: adminCookie } })).text()).replace(/<script[\s\S]*?<\/script>/g, "");
ok(adminHtml.includes("Suivi d") && adminHtml.includes("Club Pages") && adminHtml.includes("Page joueur"), "usage: /admin shows clubs and pages to the site admin");
console.log(`\n${pass} ok, ${fail} fail`);
