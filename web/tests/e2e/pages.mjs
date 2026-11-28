// Chaque page, chargée avec une session, doit arriver dessinée par le serveur (et sans erreur de rendu).
// Garde-fou : des lignes SQLite passées telles quelles à un composant du navigateur font planter la page.
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { totpCode } from "../../src/lib/totp.ts";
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
const meAdmin = await (await fetch(B + "/api/auth/me", { headers: { cookie: adminCookie } })).json();
const meOwner = await api("/api/auth/me");
ok(meAdmin.admin === true && meOwner.admin === false, "usage: only the site admin gets the menu link");

// mode support et corrections : seulement l'éditeur, tout est noté
const wsS = Number(db.prepare("INSERT INTO workspaces (name) VALUES ('Club Support')").run().lastInsertRowid);
const ownerS = Number(db.prepare("INSERT INTO users (workspace_id, email, name, role) VALUES (?, ?, 'Owner S', 'owner')").run(wsS, `s-${wsS}@tests.fr`).lastInsertRowid);
const teamS = Number(db.prepare("INSERT INTO teams (workspace_id, name, discord_channel_id) VALUES (?, 'Equipe Support', '123456789012345678')").run(wsS).lastInsertRowid);
const post = (path, cookieHeader, json, method = "POST") => fetch(B + path, { method, headers: { "content-type": "application/json", origin: B, cookie: cookieHeader }, body: json && JSON.stringify(json) });
ok((await post("/api/admin/support", cookie, { ws: wsS })).status === 404, "admin: a club owner cannot open support mode");
const enter = await post("/api/admin/support", adminCookie, { ws: wsS });
const supportCookie = `${adminCookie}; ${enter.headers.get("set-cookie").split(";")[0]}`;
const teamsS = await (await fetch(B + "/api/teams", { headers: { cookie: supportCookie } })).json();
const meS = await (await fetch(B + "/api/auth/me", { headers: { cookie: supportCookie } })).json();
ok(enter.status === 200 && teamsS.length === 1 && teamsS[0].name === "Equipe Support" && meS.support === "Club Support", "admin: support mode opens the club's space");
await post("/api/teams", supportCookie, { name: "Equipe Ajoutee" });
ok(db.prepare("SELECT count(*) AS n FROM usage_log WHERE workspace_id = ? AND actor = 'admin' AND action = 'support' AND detail = 'POST /api/teams'").get(wsS).n === 1, "admin: changes in support mode are logged");
ok((await post("/api/admin/fix", cookie, { action: "team-discord", id: teamS })).status === 404, "admin: a club owner cannot use quick fixes");
ok((await post("/api/admin/fix", adminCookie, { action: "team-discord", id: teamS })).status === 200 && db.prepare("SELECT discord_channel_id FROM teams WHERE id = ?").get(teamS).discord_channel_id === null, "admin: quick fix unlinks a Discord channel");
ok((await post("/api/admin/fix", adminCookie, { action: "delete-user", id: ownerS })).status === 400, "admin: the only owner of a club cannot be deleted");
const blocked = [
  await fetch(B + "/api/workspace", { headers: { cookie: supportCookie } }),
  await post("/api/workspace", supportCookie, { confirm: "Club Support" }, "DELETE"),
  await post("/api/access", supportCookie, { email: "x@tests.fr" }),
];
ok(blocked.every((r) => r.status === 403) && db.prepare("SELECT id FROM workspaces WHERE id = ?").get(wsS), "admin: support mode cannot export, delete the club or manage staff access");
const clubHtml =(await (await fetch(`${B}/admin/clubs/${wsS}`, { headers: { cookie: adminCookie } })).text()).replace(/<script[\s\S]*?<\/script>/g, "");
ok(clubHtml.includes("Equipe Support") && clubHtml.includes("Owner S"), "admin: club page shows teams and staff");
const leave = await post("/api/admin/support", supportCookie, undefined, "DELETE");
ok(leave.status === 200 && /numori_support=;|Max-Age=0|expires=Thu, 01 Jan 1970/i.test(leave.headers.get("set-cookie") ?? ""), "admin: leaving support mode clears the cookie");

// journal des erreurs : l'adresse est gardée sans ses paramètres (un lien perso ne doit pas y finir)
await post("/api/errors", "", { message: "Erreur de test", path: "/mes-dispos?t=secret" });
const err = db.prepare("SELECT path FROM error_log WHERE message = 'Erreur de test'").get();
ok(err?.path === "/mes-dispos", "errors: page errors are logged without query parameters");

// mot de passe oublié : l'éditeur crée un lien sur le compte existant ; l'utiliser déconnecte les autres appareils
ok((await post("/api/admin/fix", cookie, { action: "password-link", id: ownerS })).status === 404, "password: a club owner cannot use the admin reset link");
const reset = await (await post("/api/admin/fix", adminCookie, { action: "password-link", id: ownerS })).json();
const accepted = await post(`/api/invitations/${reset.token}`, "", { password: "nouveau-mdp-1234" });
const ownerRow = db.prepare("SELECT password_hash, session_version FROM users WHERE id = ?").get(ownerS);
ok(reset.token && accepted.status === 200 && ownerRow.password_hash?.startsWith("scrypt:") && ownerRow.session_version >= 1, "password: admin reset link sets a new password and signs out other devices");
ok((await post(`/api/invitations/${reset.token}`, "", { password: "encore-un-autre-1" })).status === 404, "password: a reset link works only once");

// double authentification : activée avec un premier code, demandée ensuite à la connexion, retirée par un lien de réinitialisation
const emailS = `s-${wsS}@tests.fr`;
const login = (json) => post("/api/auth/password", "", { email: emailS, password: "nouveau-mdp-1234", ...json });
const first = await login({});
const cookieS = first.headers.get("set-cookie").split(";")[0];
const setup = await (await post("/api/account/totp", cookieS, { action: "start" })).json();
const period = () => Math.floor(Date.now() / 30000);
const wrongEnable = await post("/api/account/totp", cookieS, { action: "enable", code: totpCode(setup.secret, period() + 5) });
const enabled = await post("/api/account/totp", cookieS, { action: "enable", code: totpCode(setup.secret, period()) });
ok(first.status === 200 && /^[A-Z2-7]{32}$/.test(setup.secret) && setup.uri.startsWith("otpauth://totp/") && wrongEnable.status === 400 && enabled.status === 200, "2fa: enabled only with a valid first code");
const noCode = await login({});
const reused = await login({ code: totpCode(setup.secret, period()) });
const withCode = await login({ code: totpCode(setup.secret, period() + 1) });
ok(noCode.status === 401 && (await noCode.json()).totp === true && !noCode.headers.get("set-cookie") && reused.status === 401 && withCode.status === 200, "2fa: password login asks for the code, refuses a used one, accepts the next");
const access = await (await fetch(B + "/api/access", { headers: { cookie: withCode.headers.get("set-cookie").split(";")[0] } })).json();
ok(access.me?.totp === true && !JSON.stringify(access).includes(setup.secret), "2fa: account shows it as on without exposing the secret");
const reset2 = await (await post("/api/admin/fix", adminCookie, { action: "password-link", id: ownerS })).json();
await post(`/api/invitations/${reset2.token}`, "", { password: "nouveau-mdp-1234" });
ok(db.prepare("SELECT totp_secret FROM users WHERE id = ?").get(ownerS).totp_secret === null && (await login({})).status === 200, "2fa: a reset link removes it (lost phone)");

// relance de la veille : seulement les convoqués sans réponse, une fois, et pas juste après une convocation
const botGet = (path) => fetch(B + path, { headers: { authorization: `Bearer ${process.env.NUMORI_BOT_KEY}` } });
const at = (h) => new Date(Date.now() + h * 3600e3).toISOString();
const soon = await api("/api/events", "POST", { team_id: team.id, type: "TRAINING", title: "Entrainement proche", start_at: at(20), end_at: at(21) });
const later = await api("/api/events", "POST", { team_id: team.id, type: "SCRIM", title: "Scrim relance", start_at: at(48), end_at: at(49) });
const nudgeOf = (id) => db.prepare("SELECT nudge_sent FROM events WHERE id = ?").get(id).nudge_sent;
ok(nudgeOf(soon.id) === 1 && nudgeOf(later.id) === 0, "nudge: no reminder right after convening for an event less than 25 h away");
db.prepare("UPDATE events SET start_at = ?, end_at = ? WHERE id = ?").run(at(20), at(21), later.id);
db.prepare("UPDATE teams SET discord_channel_id = '223456789012345678' WHERE id = ?").run(team.id);
const due = await (await botGet("/api/bot/nudges")).json();
const mine = due.find((e) => e.id === later.id);
ok(mine && mine.pending.length === 1 && mine.pending[0].name === "Joueur Pages" && !due.some((e) => e.id === soon.id), "nudge: the bot gets players who have not answered");
await fetch(`${B}/api/bot/nudges/${later.id}`, { method: "POST", headers: { authorization: `Bearer ${process.env.NUMORI_BOT_KEY}` } });
ok(nudgeOf(later.id) === 1 && !(await (await botGet("/api/bot/nudges")).json()).some((e) => e.id === later.id), "nudge: sent only once");
ok((await fetch(B + "/api/bot/nudges")).status === 401, "nudge: bot route needs the bot key");

// VOD review : dépôt par morceaux, lecture par plages, remarques avec mention, accès joueur, bot
const bytes = new Uint8Array(3000).map((_, i) => i % 251);
ok((await post("/api/vods", cookie, { team_id: team.id, title: "Mauvais", mime: "video/x-matroska", size: 10 })).status === 400, "vod: unplayable format refused");
ok((await post("/api/vods", cookie, { team_id: team.id, title: "Trop gros", mime: "video/mp4", size: 3 * 1024 ** 3 })).status === 400, "vod: files over 2 GB refused");
const vod = await (await post("/api/vods", cookie, { team_id: team.id, title: "Scrim review", mime: "video/mp4", size: bytes.length })).json();
const chunk = (offset, part) => fetch(`${B}/api/vods/${vod.id}/chunk?offset=${offset}`, { method: "PUT", headers: { "content-type": "application/octet-stream", origin: B, cookie }, body: part });
const c1 = await chunk(0, bytes.slice(0, 2000));
const bad = await chunk(500, bytes.slice(2000));
const c2 = await chunk(2000, bytes.slice(2000));
ok(c1.status === 200 && bad.status === 409 && (await bad.json()).received === 2000 && (await c2.json()).ready === true, "vod: chunked upload resumes at the right offset and completes");
const ranged = await fetch(`${B}/api/vods/${vod.id}/file`, { headers: { cookie, range: "bytes=100-199" } });
const part = new Uint8Array(await ranged.arrayBuffer());
ok(ranged.status === 206 && ranged.headers.get("content-range") === `bytes 100-199/${bytes.length}` && part.length === 100 && part[0] === bytes[100], "vod: video is served by byte ranges");
db.prepare("UPDATE players SET discord_id = '323456789012345678' WHERE id = ?").run(team.players[0].id);
const note = await (await post(`/api/vods/${vod.id}/notes`, cookie, { at: 902.4, text: "Peek seul sans info", mentions: [team.players[0].id, 999999] })).json();
ok(note.at === 902.4 && note.mentions.length === 1 && note.mentions[0] === team.players[0].id, "vod: note saved, mentions limited to the team");
const mentions = await (await botGet("/api/bot/vod-mentions")).json();
const m = mentions.find((x) => x.id === note.id);
ok(m && m.players[0].discord_id === "323456789012345678" && m.vod_id === vod.id && Math.floor(m.at) === 902, "vod: the bot gets the mention to post");
await fetch(`${B}/api/bot/vod-mentions/${note.id}`, { method: "POST", headers: { authorization: `Bearer ${process.env.NUMORI_BOT_KEY}` } });
ok(!(await (await botGet("/api/bot/vod-mentions")).json()).some((x) => x.id === note.id), "vod: a mention is posted only once");
const asPlayer = await fetch(`${B}/api/vods/${vod.id}/file?t=${encodeURIComponent(playerToken)}`, { headers: { range: "bytes=0-9" } });
const anon = await fetch(`${B}/api/vods/${vod.id}/file`);
// un compte neuf d'un autre club (celui du test « mot de passe » a été déconnecté)
const strangerCookie = session(Number(db.prepare("INSERT INTO users (workspace_id, email, name, role) VALUES (?, ?, 'Autre', 'owner')").run(wsS, `o-${wsS}@tests.fr`).lastInsertRowid));
const otherClub = await fetch(`${B}/api/vods/${vod.id}/file`, { headers: { cookie: strangerCookie } });
ok(asPlayer.status === 206 && anon.status === 404 && (await api(`/api/vods/${vod.id}`)).notes.length === 1 && (await fetch(`${B}/api/vods/${vod.id}`, { headers: { cookie: strangerCookie } })).status === 404 && otherClub.status === 404, "vod: team players can watch, strangers and other clubs cannot");
const playerPage = (await (await fetch(`${B}/vod/${vod.id}?at=902&t=${encodeURIComponent(playerToken)}`)).text()).replace(/<script[\s\S]*?<\/script>/g, "");
ok(playerPage.includes("Scrim review") && playerPage.includes("Peek seul sans info"), "vod: player page shows the video and notes");
await post(`/api/vods/${vod.id}`, cookie, undefined, "DELETE");
ok(!db.prepare("SELECT 1 FROM vods WHERE id = ?").get(vod.id) && !db.prepare("SELECT 1 FROM vod_notes WHERE id = ?").get(note.id), "vod: deleting a VOD removes its notes");

// LoL : carnet de drafts (scénarios, fearless, lanes, joueurs) et pool de champions d'un joueur
const lol = await api("/api/teams", "POST", { name: "Equipe LoL", game: "League of Legends", players: [{ name: "Mid Pages" }] });
const board = await api("/api/boards", "POST", { kind: "draft", game: "lol", team_id: lol.id });
ok(board.draft?.tabs?.length === 1 && board.draft.tabs[0].us === "blue", "lol: a new draft board is a book with one tab, our side blue");
const tab1 = { ...board.draft.tabs[0], played: true, picks: { blue: ["Ahri", null, null, null, null], red: [null, null, null, null, null] }, players: { blue: [lol.players[0].id, null, null, null, null], red: [] } };
await api(`/api/boards/${board.id}`, "PATCH", { draft: { fearless: true, tabs: [tab1, { ...tab1, name: "Game 2", game: 2, played: false }] } });
const saved = await api(`/api/boards/${board.id}`);
ok(saved.draft.fearless === true && saved.draft.tabs.length === 2 && saved.draft.tabs[0].players.blue[0] === lol.players[0].id, "lol: tabs, fearless and players are saved");
await api(`/api/players/${lol.players[0].id}`, "PATCH", { champion_pool: [{ c: "Ahri", t: 1 }, { c: "Syndra", t: 2 }, { c: "<script>", t: 1 }] });
const pool = JSON.parse(db.prepare("SELECT champion_pool FROM players WHERE id = ?").get(lol.players[0].id).champion_pool);
ok(pool.length === 2 && pool[0].c === "Ahri" && pool[1].t === 2, "lol: champion pool saved and cleaned");
console.log(`\n${pass} ok, ${fail} fail`);
