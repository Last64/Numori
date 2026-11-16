// Fiches adversaires et formats de tournoi
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
const B = process.env.NUMORI_URL;
const SECRET = process.env.NUMORI_SECRET;
let pass = 0, fail = 0;
// une adresse à part : les suites précédentes ont pu remplir la limite d’appels par minute de l’adresse locale
{ const IP = `198.51.100.${1 + Math.floor(Math.random() * 250)}`; const f0 = globalThis.fetch; globalThis.fetch = (u, o = {}) => f0(u, { ...o, headers: { "x-forwarded-for": IP, ...(o.headers ?? {}) } }); }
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

// ---- bourse aux scrims entre clubs
const C = club("Club Trois"), L = club("Club LoL");
const teamX = await (await req("/api/teams", { method: "POST", cookie: X.cookie, json: { name: "Xeno", game: "Valorant" } })).json();
const teamC = await (await req("/api/teams", { method: "POST", cookie: C.cookie, json: { name: "Corsair", game: "Valorant" } })).json();
await req("/api/teams", { method: "POST", cookie: L.cookie, json: { name: "Lumen", game: "League of Legends" } });
const at = new Date(Date.now() + 2 * 86400e3);
ok((await req("/api/scrims", { method: "POST", cookie: A.cookie, json: { team_id: team.id, start_at: new Date(Date.now() - 3600e3).toISOString() } })).status === 400, "scrim slot in the past refused");
ok((await req("/api/scrims", { method: "POST", cookie: A.cookie, json: { team_id: teamX.id, start_at: at.toISOString() } })).status === 400, "cannot publish a slot for another club's team");
r = await req("/api/scrims", { method: "POST", cookie: A.cookie, json: { team_id: team.id, start_at: at.toISOString(), minutes: 120, level: "Ascendant", format: "BO1", contact: "Discord : alpha" } });
const offerId = (await r.json()).id;
ok(r.status === 201 && offerId, "club A publishes a scrim slot");
let bx = await (await req("/api/scrims", { cookie: X.cookie })).json();
const seen = bx.open.find((o) => o.id === offerId);
ok(seen && seen.club === "Club Compet" && seen.team === "Alpha" && seen.level === "Ascendant" && !JSON.stringify(seen).includes("workspace_id"), "another Valorant club sees the slot, without internal ids");
ok(!(await (await req("/api/scrims", { cookie: L.cookie })).json()).open.some((o) => o.id === offerId), "a club without a Valorant team does not see it");
ok(!(await (await req("/api/scrims", { cookie: A.cookie })).json()).open.some((o) => o.id === offerId), "the club does not see its own slot among the others");
ok((await req(`/api/scrims/${offerId}`, { method: "POST", cookie: A.cookie, json: { team_id: team.id } })).status === 400, "a club cannot request its own slot");
ok((await req(`/api/scrims/${offerId}`, { method: "POST", cookie: X.cookie, json: { team_id: teamC.id } })).status === 400, "cannot offer another club's team");
ok((await req(`/api/scrims/${offerId}`, { method: "POST", cookie: X.cookie, json: { team_id: teamX.id, message: "Lineup complète", contact: "Discord : xeno" } })).status === 201, "club X offers its team");
ok((await req(`/api/scrims/${offerId}`, { method: "POST", cookie: X.cookie, json: { team_id: teamX.id } })).status === 400, "same team cannot ask twice");
await req(`/api/scrims/${offerId}`, { method: "POST", cookie: C.cookie, json: { team_id: teamC.id } });
let mineA = (await (await req("/api/scrims", { cookie: A.cookie })).json()).mine.find((o) => o.id === offerId);
ok(mineA.requests.length === 2 && mineA.requests[0].team === "Xeno" && mineA.requests[0].contact === "Discord : xeno", "the publishing club sees both requests");
ok((await (await req("/api/scrims", { cookie: X.cookie })).json()).requests[0].contact === null, "the requesting club gets the contact only once accepted");
const reqX = mineA.requests.find((x) => x.team === "Xeno").id;
ok((await req(`/api/scrims/requests/${reqX}`, { method: "PATCH", cookie: X.cookie, json: { action: "accept" } })).status === 400, "only the publishing club can accept");
ok((await req(`/api/scrims/requests/${reqX}`, { method: "PATCH", cookie: A.cookie, json: { action: "accept" } })).status === 200, "club A accepts Xeno");
const evA = db.prepare("SELECT * FROM events WHERE team_id = ? AND opponent = 'Xeno'").get(team.id);
const evX = db.prepare("SELECT * FROM events WHERE team_id = ? AND opponent = 'Alpha'").get(teamX.id);
ok(evA && evX && evA.start_at === at.toISOString() && evA.type === "SCRIM" && evX.notes.includes("Discord : alpha"), "the scrim is in both clubs' planning, with each other's contact");
mineA = (await (await req("/api/scrims", { cookie: A.cookie })).json()).mine.find((o) => o.id === offerId);
ok(mineA.status === "TAKEN" && mineA.requests.find((x) => x.team === "Corsair").status === "DECLINED", "slot taken, the other request declined");
bx = await (await req("/api/scrims", { cookie: X.cookie })).json();
ok(bx.requests[0].status === "ACCEPTED" && bx.requests[0].contact === "Discord : alpha" && !bx.open.some((o) => o.id === offerId), "club X sees the acceptance and the contact; the slot is no longer open");
ok((await req(`/api/scrims/${offerId}`, { method: "DELETE", cookie: A.cookie })).status === 404, "a taken slot cannot be withdrawn");
ok((await req("/api/scrims", { cookie: "" })).status === 401, "scrims need a session");

// ---- page publique du club
const staffA = session(Number(db.prepare("INSERT INTO users (workspace_id, email, name, role) VALUES (?, ?, 'Coach', 'staff')").run(A.ws, `coach-${A.ws}@tests.fr`).lastInsertRowid));
const mStart = new Date(Date.now() + 5 * 86400e3);
await req("/api/events", { method: "POST", cookie: A.cookie, json: { team_id: team.id, type: "MATCH", title: "Ligue J4", opponent: "Rival Public", notes: "NOTE-SECRETE", start_at: mStart.toISOString(), end_at: new Date(mStart.getTime() + 7200e3).toISOString() } });
await req(`/api/teams/${team.id}/players`, { method: "POST", cookie: A.cookie, json: { name: "PseudoVisible", discord_id: "123456789012345678" } });
ok((await req("/api/workspace/public", { method: "PUT", cookie: staffA, json: { enabled: true, slug: "club-compet" } })).status === 403, "only the owner turns on the public page");
ok((await req("/api/workspace/public", { method: "PUT", cookie: A.cookie, json: { enabled: true, slug: "Pas Bon!" } })).status === 400, "invalid address refused");
ok((await req("/api/workspace/public", { method: "PUT", cookie: A.cookie, json: { enabled: true, slug: "admin" } })).status === 400, "reserved address refused");
r = await req("/api/workspace/public", { method: "PUT", cookie: A.cookie, json: { enabled: true, slug: "club-compet", roster: false } });
ok(r.status === 200 && (await r.json()).enabled, "owner turns the public page on");
ok((await req("/api/workspace/public", { method: "PUT", cookie: X.cookie, json: { enabled: true, slug: "club-compet" } })).status === 400, "another club cannot take the same address");
let page = await (await fetch(`${B}/club/club-compet`)).text();
const visible = page.replace(/<script[\s\S]*?<\/script>/g, "");
ok(visible.includes("Club Compet") && visible.includes("Alpha") && visible.includes("Rival Public"), "public page shows the club, its teams and official matches, without signing in");
ok(!page.includes("Scrim vs Xeno") && !page.includes("NOTE-SECRETE") && !page.includes("123456789012345678") && !page.includes("PseudoVisible"), "no scrims, notes, Discord ids, or player names when not chosen");
await req("/api/workspace/public", { method: "PUT", cookie: A.cookie, json: { enabled: true, slug: "club-compet", roster: true } });
page = await (await fetch(`${B}/club/club-compet`)).text();
ok(page.includes("PseudoVisible") && !page.includes("123456789012345678"), "player names shown once chosen, still no Discord ids");
await req("/api/workspace/public", { method: "PUT", cookie: A.cookie, json: { enabled: false } });
page = await (await fetch(`${B}/club/club-compet`)).text();
ok(!page.replace(/<script[\s\S]*?<\/script>/g, "").includes("Rival Public") && page.includes("noindex"), "turned off: the page is gone and not indexed");

// ---- un joueur efface ses données depuis son lien perso
const pv = db.prepare("SELECT id FROM players WHERE name = 'PseudoVisible' AND team_id = ?").get(team.id);
const plink = await (await req(`/api/players/${pv.id}/dispo-link`, { cookie: A.cookie })).json();
const pt = new URL(plink.url).searchParams.get("t");
const week = (await (await fetch(`${B}/api/me/slots?t=${encodeURIComponent(pt)}`)).json()).week;
await fetch(`${B}/api/me/slots?t=${encodeURIComponent(pt)}`, { method: "PUT", headers: { "content-type": "application/json", origin: B }, body: JSON.stringify({ week, cells: [{ day: 0, slot: 5, status: "YES" }] }) });
ok(db.prepare("SELECT count(*) n FROM availability_slots WHERE player_id = ?").get(pv.id).n > 0, "player has slots before erasing");
ok((await fetch(`${B}/api/me?t=faux`, { method: "DELETE", headers: { origin: B } })).status === 401, "erasing needs a valid player link");
ok((await fetch(`${B}/api/me?t=${encodeURIComponent(pt)}`, { method: "DELETE", headers: { origin: B } })).status === 200, "player erases their own data");
ok(!db.prepare("SELECT 1 FROM players WHERE id = ?").get(pv.id) && db.prepare("SELECT count(*) n FROM availability_slots WHERE player_id = ?").get(pv.id).n === 0, "profile and slots are gone");
ok((await fetch(`${B}/api/me/slots?t=${encodeURIComponent(pt)}`)).status === 401, "the link no longer works");
ok((await fetch(`${B}/conditions`)).status === 200, "terms page");

// ---- lien d'équipe : un seul lien, chaque joueur choisit son pseudo
await req(`/api/teams/${team.id}/players`, { method: "POST", cookie: A.cookie, json: { name: "SansDiscord" } });
await req(`/api/teams/${team.id}/players`, { method: "POST", cookie: A.cookie, json: { name: "AvecDiscord", discord_id: "223456789012345678" } });
ok((await req(`/api/teams/${team.id}/join-link`, { cookie: X.cookie })).status === 404, "another club cannot get the team link");
ok((await req(`/api/teams/${team.id}/join-link`)).status === 401, "team link needs a session");
const join1 = (await (await req(`/api/teams/${team.id}/join-link`, { cookie: A.cookie })).json()).url;
const join1b = (await (await req(`/api/teams/${team.id}/join-link`, { cookie: A.cookie })).json()).url;
ok(/\/equipe\/[A-Za-z0-9_-]{20,}$/.test(join1) && join1 === join1b, "team link created once and stable");
const jt = join1.split("/equipe/")[1];
let jpage = await (await fetch(`${B}/equipe/${jt}`)).text();
ok(jpage.includes("SansDiscord") && jpage.includes("AvecDiscord") && !jpage.includes("223456789012345678"), "team page lists player names, never Discord ids");
const sd = db.prepare("SELECT id FROM players WHERE name = 'SansDiscord' AND team_id = ?").get(team.id).id;
const ad = db.prepare("SELECT id FROM players WHERE name = 'AvecDiscord' AND team_id = ?").get(team.id).id;
let jr = await fetch(`${B}/api/join/${jt}?p=${sd}`, { redirect: "manual" });
const loc = jr.headers.get("location") ?? "";
ok(jr.status === 303 && loc.startsWith("/mes-dispos?t=p"), "player without Discord goes straight to their page");
ok((await fetch(`${B}/api/me/slots?t=${encodeURIComponent(new URL(loc, B).searchParams.get("t"))}`)).status === 200, "the page opened from the team link works");
jr = await fetch(`${B}/api/join/${jt}?p=${ad}`, { redirect: "manual" });
ok(jr.status === 303 && jr.headers.get("location").includes("/api/auth/discord/start?mode=recover"), "player with Discord must confirm with Discord");
const otherTeam = await (await req("/api/teams", { method: "POST", cookie: X.cookie, json: { name: "Autre", game: "Valorant" } })).json();
await req(`/api/teams/${otherTeam.id}/players`, { method: "POST", cookie: X.cookie, json: { name: "Etranger" } });
const et = db.prepare("SELECT id FROM players WHERE team_id = ?").get(otherTeam.id).id;
jr = await fetch(`${B}/api/join/${jt}?p=${et}`, { redirect: "manual" });
ok(jr.status === 303 && jr.headers.get("location").startsWith("/equipe/"), "a player from another team cannot be picked");
const join2 = (await (await req(`/api/teams/${team.id}/join-link`, { method: "POST", cookie: A.cookie })).json()).url;
ok(join2 !== join1, "changing the link gives a new one");
jpage = await (await fetch(`${B}/equipe/${jt}`)).text();
ok(jpage.includes("Lien introuvable") && !jpage.includes("SansDiscord"), "the old link no longer works");

// ---- espace joueur : connexion Discord, toutes ses équipes (ici deux clubs), une seule grille de dispos
const signed = (payload) => `${Buffer.from(payload).toString("base64url")}.${crypto.createHmac("sha256", SECRET).update(payload).digest("base64url")}`;
const DID = "223456789012345678";
db.prepare("UPDATE players SET discord_id = ? WHERE team_id = ? AND name = 'Etranger'").run(DID, otherTeam.id);
const pcookie = `numori_player=${signed(`player:${DID}:${Date.now() + 3600e3}`)}`;
ok((await fetch(`${B}/api/joueur/slots`)).status === 401, "player space needs a Discord sign-in");
ok((await fetch(`${B}/api/joueur/slots`, { headers: { cookie: `numori_player=${signed(`player:${DID}:${Date.now() - 1000}`)}` } })).status === 401, "expired player session refused");
ok((await fetch(`${B}/api/joueur/slots`, { headers: { cookie: pcookie.replace(/.$/, "x") } })).status === 401, "tampered player session refused");
let ps = await (await fetch(`${B}/api/joueur/slots`, { headers: { cookie: pcookie } })).json();
ok(ps.teams === 2, "both teams of this Discord account found, across two clubs");
r = await fetch(`${B}/api/joueur/slots`, { method: "PUT", headers: { cookie: pcookie, "content-type": "application/json", origin: B }, body: JSON.stringify({ week: ps.week, cells: [{ day: 2, slot: 3, status: "YES" }] }) });
ok(r.status === 200, "shared grid saved");
ok(db.prepare("SELECT count(*) n FROM availability_slots WHERE player_id IN (?, ?) AND day = 2 AND slot = 3").get(ad, et).n === 2, "one change applied to every team");
const spage = await (await fetch(`${B}/joueur`, { headers: { cookie: pcookie } })).text();
ok(spage.includes("Alpha") && spage.includes("Autre") && spage.includes("Club Compet") && spage.includes("Club Espion"), "player space lists each team and its club");
ok(!(await (await fetch(`${B}/joueur`)).text()).includes("Club Compet"), "without sign-in, the page only offers to connect");
const pl = await fetch(`${B}/api/auth/discord/start?mode=playerlogin`, { redirect: "manual" });
const plu = new URL(pl.headers.get("location") ?? "http://x");
ok(plu.host === "discord.com" && plu.searchParams.get("scope") === "identify", "player sign-in asks Discord for identity only");

console.log(`\n${pass} ok, ${fail} fail`);
