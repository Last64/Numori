// Fiches adversaires et formats de tournoi
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
const B = process.env.NUMORI_URL;
const SECRET = process.env.NUMORI_SECRET;
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : fail++; console.log(c ? "OK  " : "FAIL", m); };
const db = new DatabaseSync(process.env.NUMORI_DB);
const req = (path, { method = "GET", cookie = "", json } = {}) =>
  fetch(B + path, { method, redirect: "manual", headers: { "content-type": "application/json", origin: B, cookie }, body: json ? JSON.stringify(json) : undefined });
const session = (uid) => {
  const payload = `u${uid}.${Date.now() + 3600e3}`;
  return `planning_session=${payload}.${crypto.createHmac("sha256", SECRET).update(payload).digest("hex")}`;
};
const club = (name) => {
  const ws = Number(db.prepare("INSERT INTO workspaces (name) VALUES (?)").run(name).lastInsertRowid);
  return { ws, cookie: session(Number(db.prepare("INSERT INTO users (workspace_id, email, name, role) VALUES (?, ?, 'Owner', 'owner')").run(ws, `o-${ws}@tests.fr`).lastInsertRowid)) };
};
const A = club("Club Compet"), X = club("Club Espion");
const team = await (await req("/api/teams", { method: "POST", cookie: A.cookie, json: { name: "Alpha", game: "Valorant" } })).json();
const event = async (d, opponent, result) => {
  const s = new Date(Date.now() + d * 86400e3);
  const e = await (await req("/api/events", { method: "POST", cookie: A.cookie, json: { team_id: team.id, type: "SCRIM", title: `Scrim ${opponent}`, opponent, start_at: s.toISOString(), end_at: new Date(s.getTime() + 7200e3).toISOString() } })).json();
  if (result) await req(`/api/events/${e.id}`, { method: "PATCH", cookie: A.cookie, json: { result } });
  return e;
};

// ---- adversaires
await event(-10, "Team Vortex", { scoreUs: 2, scoreThem: 1, maps: [{ map: "Ascent", us: 13, them: 9 }, { map: "Bind", us: 8, them: 13 }, { map: "Ascent", us: 13, them: 11 }] });
await event(-3, "team vortex ", { scoreUs: 0, scoreThem: 2, maps: [{ map: "Bind", us: 10, them: 13 }, { map: "Haven", us: 5, them: 13 }] });
await event(4, "Team  Vortex");
await event(-1, "Nébula");
let list = await (await req("/api/opponents", { cookie: A.cookie })).json();
const vortex = list.find((o) => o.key === "team vortex");
ok(list.length === 2 && vortex && vortex.played === 2 && vortex.wins === 1 && vortex.losses === 1 && vortex.nextAt, "opponents grouped by name (case and spaces ignored), with record and next match");
ok(list[0].key === "team vortex", "opponent with an upcoming match listed first");
let o = await (await req(`/api/opponents/file?nom=${encodeURIComponent("TEAM VORTEX")}`, { cookie: A.cookie })).json();
const ascent = o.maps.find((m) => m.map === "Ascent"), bind = o.maps.find((m) => m.map === "Bind");
ok(o.matches.length === 2 && o.upcoming.length === 1 && ascent.played === 2 && ascent.wins === 2 && bind.losses === 2 && ascent.roundsUs === 26, "opponent detail: history, upcoming and per-map record");
ok(o.teams.length === 1 && o.teams[0].name === "Alpha" && !o.hasFile, "detail lists our teams that faced them");
let r = await req("/api/opponents/file", { method: "PUT", cookie: A.cookie, json: { name: "Team Vortex", notes: "Jouent B", players: ["Zyro", "Kash", "Zyro", ""], link: "https://liquipedia.net/valorant/Vortex" } });
o = await r.json();
ok(r.status === 200 && o.hasFile && o.file.notes === "Jouent B" && o.file.players.length === 2 && o.played === 2, "file saved, duplicate players dropped, record kept");
ok((await req("/api/opponents/file", { method: "PUT", cookie: A.cookie, json: { name: "Team Vortex", link: "javascript:alert(1)" } })).status === 400, "unsafe link refused");
r = await req("/api/opponents/file", { method: "PUT", cookie: A.cookie, json: { name: "Équipe Future", notes: "Pas encore jouée" } });
ok(r.status === 200 && (await (await req("/api/opponents", { cookie: A.cookie })).json()).some((x) => x.name === "Équipe Future" && x.played === 0), "file for an opponent not yet played");
ok((await (await req("/api/opponents", { cookie: X.cookie })).json()).length === 0, "another club sees none of these opponents");
ok((await req(`/api/opponents/file?nom=${encodeURIComponent("Team Vortex")}`, { cookie: X.cookie })).status === 404, "another club cannot read the file");
ok((await req(`/api/opponents/file?nom=${encodeURIComponent("Team Vortex")}`, { method: "DELETE", cookie: X.cookie })).status === 404, "another club cannot delete the file");
ok((await req(`/api/opponents/file?nom=${encodeURIComponent("team vortex")}`, { method: "DELETE", cookie: A.cookie })).status === 200, "file deleted");
o = await (await req(`/api/opponents/file?nom=${encodeURIComponent("Team Vortex")}`, { cookie: A.cookie })).json();
ok(!o.hasFile && o.file.notes === "" && o.played === 2, "after deletion the record from the planning remains");
ok((await req("/api/opponents", { cookie: "" })).status === 401, "opponents need a session");
const exp = await (await req("/api/workspace", { cookie: A.cookie })).json();
ok(Array.isArray(exp.opponents) && exp.opponents.some((x) => x.name === "Équipe Future"), "opponent files are in the club export");

// ---- tournois : double élimination
const score = (t, matchId, sa, sb) => req(`/api/tournaments/${t}`, { method: "PATCH", cookie: A.cookie, json: { score: { matchId, sa, sb } } });
r = await req("/api/tournaments", { method: "POST", cookie: A.cookie, json: { name: "Coupe DE", game: "valorant", format: "double", best_of: 3, team_id: team.id, participants: ["B", "C", "D"] } });
let t = await r.json();
ok(r.status === 201 && t.format === "double" && t.matches.length === 6 && t.matches.filter((m) => m.bracket === "L").length === 2, "double elimination created (4 teams: 6 matches)");
ok((await score(t.id, "w0m0", 1, 1)).status === 400, "no draw in a bracket");
await score(t.id, "w0m0", 0, 2); // Alpha (tête de série 1) perd
t = await (await score(t.id, "w0m1", 2, 1)).json();
const l0 = t.matches.find((m) => m.id === "l0m0");
ok(l0.a === "p1" && l0.b, "the loser drops into the losers bracket");
r = await req(`/api/tournaments/${t.id}`, { method: "PATCH", cookie: A.cookie, json: { schedule: { matchId: "l0m0", start_at: new Date(Date.now() + 86400e3).toISOString() } } });
t = await r.json();
const ev = t.matches.find((m) => m.id === "l0m0").event_id;
const planned = await (await req(`/api/events/${ev}`, { cookie: A.cookie })).json();
ok(planned.title.includes("Tableau des perdants") && planned.type === "TOURNAMENT", "losers bracket match scheduled with its name");
await req(`/api/events/${ev}`, { method: "PATCH", cookie: A.cookie, json: { result: { scoreUs: 2, scoreThem: 0, maps: [] } } });
t = await (await req(`/api/tournaments/${t.id}`, { cookie: A.cookie })).json();
const l0done = t.matches.find((m) => m.id === "l0m0");
ok(l0done.sa === 2 && l0done.sb === 0 && t.matches.find((m) => m.id === "l1m0").a === "p1", "result entered on the match page moves the bracket");
await score(t.id, "w1m0", 2, 0);
await score(t.id, "l1m0", 2, 1);
t = await (await score(t.id, "gf", 2, 1)).json();
const list2 = await (await req("/api/tournaments", { cookie: A.cookie })).json();
ok(list2.find((x) => x.id === t.id)?.champion, "grand final decides the champion");

// ---- tournois : poules puis phase finale
r = await req("/api/tournaments", { method: "POST", cookie: A.cookie, json: { name: "Ligue", game: "valorant", format: "groups", participants: ["A1", "A2", "A3", "A4", "A5", "A6"], groups: 4 } });
ok(r.status === 400, "groups: at least two teams per group");
r = await req("/api/tournaments", { method: "POST", cookie: A.cookie, json: { name: "Ligue", game: "valorant", format: "groups", participants: ["A1", "A2", "A3", "A4", "A5", "A6", "A7", "A8"], groups: 2, qualified: 2 } });
t = await r.json();
ok(r.status === 201 && t.participants.every((p) => p.group === 0 || p.group === 1) && t.matches.filter((m) => m.bracket === "G").length === 12, "groups created: 2 groups of 4, 12 group matches");
const g0 = t.matches.find((m) => m.bracket === "G");
ok((await score(t.id, g0.id, 1, 1)).status === 200, "draws allowed in a group");
for (const m of t.matches.filter((x) => x.bracket === "G")) t = await (await score(t.id, m.id, m.id === g0.id ? 1 : 2, m.id === g0.id ? 1 : 0)).json();
const semis = t.matches.filter((m) => m.bracket === "P" && m.round === 0);
ok(semis.every((m) => m.a && m.b), "playoff filled once the groups are finished");
ok((await score(t.id, semis[0].id, 1, 1)).status === 400, "no draw in the playoff");
ok((await req(`/api/tournaments/${t.id}`, { cookie: X.cookie })).status === 404, "another club cannot see the tournament");

console.log(`\n${pass} ok, ${fail} fail`);
