// Semaine type, agendas par abonnement, notifications du staff, export et suppression d'un espace, état du site
import crypto from "node:crypto";
import fs from "node:fs";
import https from "node:https";
import { DatabaseSync } from "node:sqlite";
const B = process.env.NUMORI_URL;
const SECRET = process.env.NUMORI_SECRET;
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : fail++; console.log(c ? "OK  " : "FAIL", m); };
const db = new DatabaseSync(process.env.NUMORI_DB);
const req = (path, { method = "GET", cookie = "", json, headers = {} } = {}) =>
  fetch(B + path, { method, redirect: "manual", headers: { "content-type": "application/json", origin: B, cookie, ...headers }, body: json ? JSON.stringify(json) : undefined });
const session = (uid) => {
  const payload = `u${uid}.${Date.now() + 3600e3}`;
  return `planning_session=${payload}.${crypto.createHmac("sha256", SECRET).update(payload).digest("hex")}`;
};

// un club de test avec son propriétaire, une équipe et deux joueurs
const ws = Number(db.prepare("INSERT INTO workspaces (name) VALUES ('Club Tests')").run().lastInsertRowid);
const owner = Number(db.prepare("INSERT INTO users (workspace_id, email, name, role) VALUES (?, ?, 'Owner', 'owner')").run(ws, `owner-${ws}@tests.fr`).lastInsertRowid);
const staff = Number(db.prepare("INSERT INTO users (workspace_id, email, name, role) VALUES (?, ?, 'Coach', 'staff')").run(ws, `coach-${ws}@tests.fr`).lastInsertRowid);
const O = session(owner), S = session(staff);
const team = await (await req("/api/teams", { method: "POST", cookie: O, json: { name: "Alpha", game: "Valorant" } })).json();
for (const name of ["Un", "Deux"]) await req(`/api/teams/${team.id}/players`, { method: "POST", cookie: O, json: { name } });
const players = (await (await req(`/api/teams/${team.id}`, { cookie: O })).json()).players;

// création d'équipe avec son roster en une fois
const stranger0 = () => {
  const w = Number(db.prepare("INSERT INTO workspaces (name) VALUES ('Club voisin')").run().lastInsertRowid);
  return session(Number(db.prepare("INSERT INTO users (workspace_id, email, name, role) VALUES (?, ?, 'Y', 'owner')").run(w, `y-${w}@tests.fr`).lastInsertRowid));
};
let r = await req("/api/teams", { method: "POST", cookie: O, json: { name: "Bravo", game: "Valorant", players: [{ name: "Kairo", role: "Duelist" }, { name: "Ilan", is_sub: true, discord_id: "123456789012345678" }] } });
const bravo = await r.json();
ok(r.status === 201 && bravo.players.length === 2 && bravo.players.some((p) => p.name === "Ilan" && p.is_sub === 1 && p.discord_id === "123456789012345678"), "team created with its roster in one request");
r = await req("/api/teams", { method: "POST", cookie: O, json: { name: "Charlie", players: [{ name: "Kairo" }, { name: "kairo" }] } });
ok(r.status === 400 && !db.prepare("SELECT 1 FROM teams WHERE name = 'Charlie'").get(), "duplicate player names: nothing created");
ok((await req("/api/teams", { method: "POST", cookie: O, json: { name: "Delta", players: [{ role: "x" }] } })).status === 400, "player without a name refused");
const links = await (await req(`/api/teams/${bravo.id}/links`, { cookie: O })).json();
ok(links.links.length === 2 && links.links[0].name === "Kairo" && links.links.every((l) => l.url.includes("/mes-dispos?t=")), "all player links of a team, starters first");
ok((await req(`/api/teams/${bravo.id}/links`, { cookie: stranger0() })).status === 404, "another club cannot read the links");
await req(`/api/teams/${bravo.id}`, { method: "DELETE", cookie: O });

// semaine type
r =await req("/api/templates", { method: "POST", cookie: O, json: { team_id: team.id, type: "TRAINING", title: "Aim", day: 1, start: "20:00", minutes: 120 } });
ok(r.status === 201, "add a week template slot");
ok((await req("/api/templates", { method: "POST", cookie: O, json: { team_id: team.id, type: "TRAINING", title: "x", day: 9, start: "25:00", minutes: 5 } })).status === 400, "invalid slot refused");
let list = await (await req("/api/templates", { cookie: O })).json();
ok(list.length === 1 && list[0].start === "20:00" && list[0].day === 1, "week template listed");
r = await req("/api/templates", { method: "PUT", cookie: O, json: { teamIds: [team.id], items: [{ team_id: team.id, type: "SCRIM", title: "Scrim", day: 3, start: "21:00", minutes: 90 }, { team_id: team.id, type: "MATCH", title: "Match", day: 5, start: "18:30", minutes: 180 }] } });
list = await r.json();
ok(r.status === 200 && list.length === 2 && !list.some((t) => t.title === "Aim"), "save shown week replaces the template");
const other = Number(db.prepare("INSERT INTO workspaces (name) VALUES ('Autre club')").run().lastInsertRowid);
const stranger = session(Number(db.prepare("INSERT INTO users (workspace_id, email, name, role) VALUES (?, ?, 'X', 'owner')").run(other, `x-${other}@tests.fr`).lastInsertRowid));
ok((await (await req("/api/templates", { cookie: stranger })).json()).length === 0, "another club does not see the template");
ok((await req("/api/templates", { method: "POST", cookie: stranger, json: { team_id: team.id, type: "TRAINING", title: "x", day: 1, start: "20:00", minutes: 60 } })).status === 400, "another club cannot add to it");
await req(`/api/templates?id=${list[0].id}`, { method: "DELETE", cookie: stranger });
ok((await (await req("/api/templates", { cookie: O })).json()).length === 2, "another club cannot delete from it");

// agendas
const start = new Date(Date.now() + 2 * 3600e3), end = new Date(start.getTime() + 3600e3);
const ev = await (await req("/api/events", { method: "POST", cookie: O, json: { team_id: team.id, type: "MATCH", title: "Match agenda", start_at: start.toISOString(), end_at: end.toISOString() } })).json();
const { url } = await (await req("/api/calendar/key", { cookie: O })).json();
const path = new URL(url).pathname;
let ics = await (await fetch(B + path)).text();
ok(ics.startsWith("BEGIN:VCALENDAR") && ics.includes("Match agenda"), "club calendar feed works without signing in");
const { url: url2 } = await (await req("/api/calendar/key", { method: "POST", cookie: O })).json();
ok((await fetch(B + path)).status === 404 && (await fetch(B + new URL(url2).pathname)).status === 200, "new link: the old one stops working");
ok((await fetch(`${B}/api/agenda/${ws}-faux-lien-qui-ne-marche-pas`)).status === 404, "bad club link refused");
const link = (await (await req(`/api/players/${players[0].id}/dispo-link`, { cookie: O })).json()).url;
const t = new URL(link).searchParams.get("t");
const me = await (await fetch(`${B}/api/me/slots?t=${encodeURIComponent(t)}`)).json();
ics = await (await fetch(B + new URL(me.calendar).pathname)).text();
ok(ics.includes("Match agenda"), "player calendar feed has the team's events");
ok((await fetch(`${B}/api/agenda/joueur/p${players[0].id}-${"0".repeat(32)}`)).status === 404, "forged player calendar link refused");

// notifications du staff (faux service de notification en HTTPS local)
const hits = [];
let mock = null;
if (process.env.NUMORI_MOCK_KEY) {
  mock = https.createServer({ key: fs.readFileSync(process.env.NUMORI_MOCK_KEY), cert: fs.readFileSync(process.env.NUMORI_MOCK_CERT) }, (q, s) => {
    q.resume();
    q.on("end", () => { hits.push(q.url); s.writeHead(201).end(); });
  });
  await new Promise((res) => mock.listen(4998, res));
  ok((await req("/api/account/push", { cookie: "" })).status === 401, "staff push needs a session");
  const k = (await (await req("/api/account/push", { cookie: S })).json()).publicKey;
  ok(typeof k === "string" && k.length > 60, "staff gets the public key");
  const ecdh = crypto.createECDH("prime256v1"); ecdh.generateKeys();
  const sub = { endpoint: "https://push.example.test/coach", keys: { p256dh: ecdh.getPublicKey().toString("base64url"), auth: crypto.randomBytes(16).toString("base64url") } };
  ok((await req("/api/account/push", { method: "POST", cookie: S, json: { subscription: sub } })).status === 200, "staff subscribes this device");
  db.prepare("UPDATE staff_push_subscriptions SET endpoint = 'https://localhost:4998/coach' WHERE user_id = ?").run(staff);
  // un joueur se déclare absent
  await fetch(`${B}/api/me/events?t=${encodeURIComponent(t)}`, { method: "PUT", headers: { "content-type": "application/json", origin: B }, body: JSON.stringify({ eventId: ev.id, status: "NO" }) });
  await new Promise((res) => setTimeout(res, 1500));
  ok(hits.length === 1, "staff notified when a player is absent");
  await fetch(`${B}/api/me/events?t=${encodeURIComponent(t)}`, { method: "PUT", headers: { "content-type": "application/json", origin: B }, body: JSON.stringify({ eventId: ev.id, status: "NO" }) });
  await new Promise((res) => setTimeout(res, 1000));
  ok(hits.length === 1, "same answer again: no second notification");
  // lineup incomplète dans les 3 heures (le rappel du bot déclenche la vérification)
  hits.length = 0;
  await fetch(`${B}/api/bot/reminders?minutes=60`, { headers: { authorization: `Bearer ${process.env.NUMORI_BOT_KEY}` } });
  await new Promise((res) => setTimeout(res, 2000));
  ok(hits.length === 1, "staff alerted: incomplete lineup 3 hours before");
  hits.length = 0;
  await fetch(`${B}/api/bot/reminders?minutes=60`, { headers: { authorization: `Bearer ${process.env.NUMORI_BOT_KEY}` } });
  await new Promise((res) => setTimeout(res, 1500));
  ok(hits.length === 0, "lineup alert sent only once");
  mock.close();
} else console.log("(notifications du staff non testées : pas de certificat de test)");

// export et suppression
ok((await req("/api/workspace", { cookie: S })).status === 403, "staff cannot export");
const data = await (await req("/api/workspace", { cookie: O })).json();
ok(data.teams.length === 1 && data.players.length === 2 && data.events.length >= 1 && data.members.length === 2 && !JSON.stringify(data).includes("password_hash"), "owner exports the club's data, without secrets");
ok(!JSON.stringify(data).includes("Autre club"), "export has nothing from another club");
ok((await req("/api/workspace", { method: "DELETE", cookie: S, json: { confirm: "Club Tests" } })).status === 403, "staff cannot delete the space");
ok((await req("/api/workspace", { method: "DELETE", cookie: O, json: { confirm: "Mauvais nom" } })).status === 400, "wrong confirmation refused");
r = await req("/api/workspace", { method: "DELETE", cookie: O, json: { confirm: "Club Tests" } });
ok(r.status === 200, "owner deletes the space");
const left = (sql) => db.prepare(sql).get(ws).n;
ok(left("SELECT count(*) n FROM teams WHERE workspace_id = ?") === 0 && left("SELECT count(*) n FROM users WHERE workspace_id = ?") === 0 && left("SELECT count(*) n FROM workspaces WHERE id = ?") === 0, "space, teams and accounts are gone");
ok(db.prepare("SELECT count(*) n FROM players WHERE team_id = ?").get(team.id).n === 0 && db.prepare("SELECT count(*) n FROM events WHERE team_id = ?").get(team.id).n === 0, "players and events are gone");
ok(db.prepare("SELECT count(*) n FROM workspaces WHERE id = ?").get(other).n === 1, "the other club is untouched");
ok((await req("/api/teams", { cookie: O })).status === 401, "the deleted owner is signed out");

// état du site
const h = await (await fetch(B + "/api/health")).json();
ok(h.status === "ok" && h.database === true, "health check answers ok");
console.log(`\n${pass} ok, ${fail} fail`);
