// Relier Discord sans identifiants, retrouver son lien, liste de démarrage, pages légales
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
const B = process.env.NUMORI_URL;
const SECRET = process.env.NUMORI_SECRET;
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : fail++; console.log(c ? "OK  " : "FAIL", m); };
for (let i = 0; i < 120; i++) { try { await fetch(B + "/login"); break; } catch { await new Promise((r) => setTimeout(r, 1000)); } }
let cookie = "";
async function call(path, method = "GET", json, extra = {}) {
  const r = await fetch(B + path, { method, redirect: "manual", headers: { "content-type": "application/json", cookie, ...extra }, body: json ? JSON.stringify(json) : undefined });
  for (const c of r.headers.getSetCookie?.() ?? []) { const kv = c.split(";")[0]; const k = kv.split("=")[0]; cookie = [...cookie.split("; ").filter((x) => x && !x.startsWith(k + "=")), kv].join("; "); }
  let body = null; const t = await r.text(); try { body = JSON.parse(t); } catch { body = t; }
  return { code: r.status, body, location: r.headers.get("location") };
}
const anon = (path) => fetch(B + path, { redirect: "manual" });

// démarrage : rien de fait
await call("/api/auth/login", "POST", { password: process.env.NUMORI_PASSWORD });
let o = (await call("/api/onboarding")).body;
ok(Object.values(o).every((v) => v === false), "onboarding: nothing done in an empty space");

const team = (await call("/api/teams", "POST", { name: "Nova", game: "Valorant", color: "#4f9e72" })).body;
await call(`/api/teams/${team.id}/players`, "POST", { name: "Kaze" });
const player = (await call(`/api/teams/${team.id}`)).body.players[0];
o = (await call("/api/onboarding")).body;
ok(o.team && o.players && !o.bot && !o.channel && !o.discord && !o.event, "onboarding: team and players checked");

// ajout du bot
const inv = (await call("/api/discord/invite")).body;
ok(inv.addUrl === "/api/auth/discord/start?mode=bot" && inv.guild === null, "no server yet: offers to add the bot");
const startBot = await call("/api/auth/discord/start?mode=bot");
const u = new URL(startBot.location);
ok(u.host === "discord.com" && u.searchParams.get("scope") === "bot" && u.searchParams.get("permissions") === "19456" && u.searchParams.get("redirect_uri") === `${B}/api/auth/discord/callback`, "add-bot goes to Discord with bot scope and permissions");
ok((await anon("/api/auth/discord/start?mode=bot")).headers.get("location").includes("erreur=session"), "add-bot needs to be signed in");
ok((await anon("/api/auth/google/start?mode=bot")).headers.get("location").includes("erreur=service"), "add-bot only exists for Discord");

// salon : refusé tant que le serveur n'est pas relié, et s'il n'est pas sur ce serveur
let r = await call(`/api/teams/${team.id}`, "PATCH", { discord_channel_id: "123456789012345678" });
ok(r.code === 400 && /Ajoute d'abord le bot/.test(r.body.error), "channel refused before the bot is added");
const db = new DatabaseSync(process.env.NUMORI_DB);
db.prepare("UPDATE workspaces SET discord_guild_id = '999999999999999999', discord_guild_name = 'Serveur test' WHERE id = 1").run();
r = await call(`/api/teams/${team.id}`, "PATCH", { discord_channel_id: "123456789012345678" });
ok(r.code === 400 && /pas sur le serveur/.test(r.body.error), "channel of another server refused");
r = await call(`/api/teams/${team.id}`, "PATCH", { discord_channel_id: "pas-un-id" });
ok(r.code === 400, "invalid channel id refused");
r = await call(`/api/teams/${team.id}`, "PATCH", { discord_channel_id: "" });
ok(r.code === 200, "clearing the channel is allowed");
ok((await call("/api/discord/invite")).body.guild?.name === "Serveur test", "linked server shown");
ok((await call("/api/onboarding")).body.bot === true, "onboarding: bot checked");

// joueur : relier son Discord, retrouver son lien
const link = (await call(`/api/players/${player.id}/dispo-link`)).body;
ok(link.expiresInDays === 90, "player links last 90 days");
const t = new URL(link.url).searchParams.get("t");
const slots = await (await fetch(`${B}/api/me/slots?t=${encodeURIComponent(t)}`)).json();
ok(slots.player.discord === false, "player page knows Discord is not linked");
const ps = await anon(`/api/auth/discord/start?mode=player&t=${encodeURIComponent(t)}`);
const pu = new URL(ps.headers.get("location"));
ok(pu.host === "discord.com" && pu.searchParams.get("scope") === "identify", "player link asks Discord for identity only");
ok((await anon("/api/auth/discord/start?mode=player&t=faux")).headers.get("location").endsWith("/mes-dispos"), "player link refused with a bad token");
const rs = new URL((await anon("/api/auth/discord/start?mode=recover")).headers.get("location"));
ok(rs.searchParams.get("scope") === "identify", "recover asks Discord for identity only");
const forged = await anon(`/api/auth/discord/callback?code=x&state=y`);
ok(forged.headers.get("location").includes("erreur=expire"), "callback without our state is rejected");

// page joueur sans lien, liste signée, liste falsifiée
let html = await (await fetch(`${B}/mes-dispos`)).text();
ok(html.includes("Retrouver ma page avec Discord"), "page without link offers Discord recovery");
const list = [{ team: "Nova", name: "Kaze", t }, { team: "Atlas", name: "Kaze", t }];
const payload = JSON.stringify(list);
const signed = `${Buffer.from(payload).toString("base64url")}.${crypto.createHmac("sha256", SECRET).update(payload).digest("base64url")}`;
html = await (await fetch(`${B}/mes-dispos?choix=${encodeURIComponent(signed)}`)).text();
ok(html.includes("Choisis ton équipe") && html.includes("Atlas"), "signed team list is shown");
const tampered = signed.replace(/.$/, (c) => (c === "A" ? "B" : "A"));
html = await (await fetch(`${B}/mes-dispos?choix=${encodeURIComponent(tampered)}`)).text();
ok(!html.includes("Choisis ton équipe"), "tampered list is ignored");
html = await (await fetch(`${B}/mes-dispos?discord=inconnu`)).text();
ok(html.includes("relié à aucun joueur"), "unknown Discord account message");

// pages légales
for (const p of ["/confidentialite", "/mentions-legales"]) ok((await fetch(B + p)).status === 200, `page ${p}`);
ok((await (await fetch(B + "/sitemap.xml")).text()).includes("/mentions-legales"), "legal notice in sitemap");
ok((await (await fetch(B + "/")).text()).includes("/mentions-legales"), "legal notice linked in the footer");
console.log(`\n${pass} ok, ${fail} fail`);
