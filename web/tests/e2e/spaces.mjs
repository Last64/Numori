// Deux clubs : B ne doit jamais voir ni modifier les données de A (et inversement)
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
const B = process.env.NUMORI_URL;
const SECRET = process.env.NUMORI_SECRET;
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : fail++; console.log(c ? "OK  " : "FAIL", m); };
const db = new DatabaseSync(process.env.NUMORI_DB);
// club B : un espace et son propriétaire, comme après une inscription Google
db.exec("DELETE FROM users WHERE email = 'rival@club-b.fr'"); db.exec("INSERT OR IGNORE INTO users (workspace_id, email, name, role) VALUES (1, 'owner-a@club-a.fr', 'Owner A', 'owner')");
const wsB = Number(db.prepare("INSERT INTO workspaces (name) VALUES ('Club B')").run().lastInsertRowid);
const userB = Number(db.prepare("INSERT INTO users (workspace_id, email, name, role) VALUES (?, 'rival@club-b.fr', 'Rival', 'owner')").run(wsB).lastInsertRowid);
const exp = Date.now() + 3600e3;
const payload = `u${userB}.${exp}`;
const tokB = `${payload}.${crypto.createHmac("sha256", SECRET).update(payload).digest("hex")}`;
const as = (cookie) => async (path, method = "GET", json) => {
  const r = await fetch(B + path, { method, headers: { "content-type": "application/json", cookie }, body: json ? JSON.stringify(json) : undefined });
  let body = null; try { body = await r.json(); } catch {}
  return { code: r.status, body };
};
const b = as(`planning_session=${tokB}`);
const login = await fetch(B + "/api/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password: process.env.NUMORI_PASSWORD }) });
const a = as(login.headers.getSetCookie()[0].split(";")[0]);

// données de A
const teamsA = (await a("/api/teams")).body;
const tA = teamsA[0];
await a(`/api/teams/${tA.id}/players`, "POST", { name: "JoueurA" });
const playerA = (await a(`/api/teams/${tA.id}`)).body.players.find((p) => p.name === "JoueurA");
const start = new Date(Date.now() + 86400e3), end = new Date(start.getTime() + 3600e3);
const evA = (await a("/api/events", "POST", { team_id: tA.id, type: "SCRIM", title: "Scrim secret A", opponent: "Adversaire A", start_at: start.toISOString(), end_at: end.toISOString() })).body;
const boardsA = (await a("/api/boards")).body;
const tourRes = await a("/api/tournaments", "POST", { name: "Tournoi A", game: "valorant", format: "single", participants: [tA.name, "X", "Y", "Z"], team_id: tA.id });
const tourA = tourRes.code === 201 ? tourRes.body : null;
const tickA = (await a("/api/support/tickets", "POST", { category: "BUG", title: "Ticket A" })).body;
ok(teamsA.length >= 1 && evA?.id && playerA?.id && tickA?.id, `A has data (teams ${teamsA.length}, event ${evA?.id}, boards ${boardsA.length}, tournament ${tourA?.id ?? "not created: " + JSON.stringify(tourRes.body)}, ticket ${tickA?.id})`);

// B ne voit rien
ok((await b("/api/teams")).body.length === 0, "B sees no teams");
ok((await b("/api/boards")).body.length === 0, "B sees no strat boards");
ok((await b("/api/tournaments")).body.length === 0, "B sees no tournaments");
ok((await b("/api/support/tickets")).body.tickets.length === 0, "B sees no tickets");
ok((await b("/api/support/summary")).body.active === 0, "B ticket counter is 0");
ok((await b(`/api/events?from=${new Date(0).toISOString()}`)).body.length === 0, "B sees no events");
const sr = (await b(`/api/search?q=${encodeURIComponent(tA.name.split(" ")[0])}`)).body;
ok(sr.events.length === 0 && sr.teams.length === 0 && sr.players.length === 0, "B search finds nothing of A");
ok(!(await (await fetch(B + "/api/calendar", { headers: { cookie: `planning_session=${tokB}` } })).text()).includes("Scrim secret A"), "B calendar has no A events");
const acc = (await b("/api/access")).body;
ok(acc.members.length === 1 && acc.members[0].email === "rival@club-b.fr" && acc.invites.length === 0 && acc.workspace.name === "Club B", "B access page shows only B");

// B ne peut pas atteindre A par numéro
ok((await b(`/api/teams/${tA.id}`)).code === 404, "B cannot read A team by id");
ok((await b(`/api/teams/${tA.id}`, "PATCH", { name: "Vole" })).code === 404, "B cannot rename A team");
ok((await b(`/api/teams/${tA.id}/players`, "POST", { name: "Intrus" })).code === 404, "B cannot add a player to A team");
ok((await b(`/api/players/${playerA.id}`, "PATCH", { name: "Vole" })).code === 404, "B cannot edit A player");
ok((await b(`/api/players/${playerA.id}`, "DELETE")).code === 404, "B cannot delete A player");
ok((await b(`/api/players/${playerA.id}/dispo-link`)).code === 404, "B cannot get the personal link of A player");
ok((await b(`/api/events/${evA.id}`)).code === 404, "B cannot read A event");
ok((await b(`/api/events/${evA.id}`, "PATCH", { title: "Vole" })).code === 404, "B cannot edit A event");
ok((await b(`/api/events/${evA.id}/availability`, "PUT", { status: "NO", playerId: playerA.id })).code === 404, "B cannot answer for A player");
ok((await b(`/api/events/${evA.id}/history`)).code === 404, "B cannot read A head-to-head");
ok((await b("/api/events", "POST", { team_id: tA.id, type: "SCRIM", title: "x", start_at: start.toISOString(), end_at: end.toISOString() })).code >= 400, "B cannot create an event in A team");
ok((await b(`/api/slots?teamId=${tA.id}`)).code === 404, "B cannot read A dispos grid");
ok((await b("/api/slots", "PUT", { playerId: playerA.id, week: "2026-11-16", cells: [] })).code === 404, "B cannot write A dispos");
const st = await b(`/api/stats?teamId=${tA.id}`);
ok(st.code >= 400, `B cannot read A stats (${st.code})`);
if (boardsA[0]) {
  ok((await b(`/api/boards/${boardsA[0].id}`)).code === 404, "B cannot read A board");
  ok((await b(`/api/boards/${boardsA[0].id}`, "PATCH", { title: "Vole" })).code === 404, "B cannot edit A board");
}
if (tourA) ok((await b(`/api/tournaments/${tourA.id}`)).code === 404, "B cannot read A tournament");
ok((await b(`/api/support/tickets/${tickA.id}`)).code === 404, "B cannot read A ticket");
ok((await b("/api/access", "POST", { email: "rival2@club-b.fr" })).code === 201, "B can invite into its own space");
const aUser = db.prepare("select id, email from users where workspace_id = 1 limit 1").get();
ok((await b("/api/access", "POST", { email: aUser.email })).code === 400, "B cannot invite a member of A");
ok((await b(`/api/access?user=${aUser.id}`, "DELETE")).code === 400, "B cannot remove a member of A");
ok((await b("/api/access", "PATCH", { userId: aUser.id, role: "staff" })).code === 400, "B cannot change the role of a member of A");

// suppressions par numéro : sans effet sur A
await b(`/api/teams/${tA.id}`, "DELETE");
await b(`/api/events/${evA.id}`, "DELETE");
if (boardsA[0]) await b(`/api/boards/${boardsA[0].id}`, "DELETE");
if (tourA) await b(`/api/tournaments/${tourA.id}`, "DELETE");
await b(`/api/support/tickets/${tickA.id}`, "DELETE");
ok((await a(`/api/teams/${tA.id}`)).code === 200 && (await a(`/api/events/${evA.id}`)).code === 200 && (await a(`/api/support/tickets/${tickA.id}`)).code === 200, "deletes by B did nothing to A");
if (boardsA[0]) ok((await a(`/api/boards/${boardsA[0].id}`)).code === 200, "A board still there");
if (tourA) ok((await a(`/api/tournaments/${tourA.id}`)).code === 200, "A tournament still there");

// B travaille dans son espace, même nom d'équipe autorisé
const tB = await b("/api/teams", "POST", { name: tA.name, game: "Valorant", color: "#22c55e" });
ok(tB.code === 201 && tB.body.workspace_id === wsB, "B creates a team with the same name as one of A");
ok(!(await a("/api/teams")).body.some((t) => t.id === tB.body.id), "A does not see the team of B");
ok((await a(`/api/teams/${tB.body.id}`)).code === 404, "A cannot read the team of B by id");

// le bot voit tous les clubs (il poste dans le salon de chaque équipe)
const bot = await fetch(B + "/api/bot/reminders?minutes=99999", { headers: { authorization: `Bearer ${process.env.NUMORI_BOT_KEY}` } });
const due = await bot.json();
ok(bot.status === 200 && due.some((e) => e.title === "Scrim secret A" && Array.isArray(e.called) && Array.isArray(e.facts)), "bot gets reminders with players to ping and details");
ok((await fetch(B + "/api/bot/reminders")).status === 401, "bot route refused without key");
ok((await b("/api/bot/reminders")).code === 401, "a club session cannot use the bot route");

// ménage
await a(`/api/events/${evA.id}`, "DELETE");
await a(`/api/players/${playerA.id}`, "DELETE");
if (tourA) await a(`/api/tournaments/${tourA.id}`, "DELETE");
await a(`/api/support/tickets/${tickA.id}`, "DELETE");
console.log(`\n${pass} ok, ${fail} fail`);
