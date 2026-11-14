// Protections : CSP, origine des requêtes, sessions révocables, limites par IP
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
const B = process.env.NUMORI_URL;
const SECRET = process.env.NUMORI_SECRET;
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : fail++; console.log(c ? "OK  " : "FAIL", m); };
for (let i = 0; i < 120; i++) { try { await fetch(B + "/login"); break; } catch { await new Promise((r) => setTimeout(r, 1000)); } }
// une adresse à part : les suites précédentes ont pu remplir la limite d'écritures par minute de l'adresse locale
const IP = `198.51.100.${1 + Math.floor(Math.random() * 250)}`;
const req = (path, { method = "GET", cookie = "", json, headers = {} } = {}) =>
  fetch(B + path, { method, redirect: "manual", headers: { "content-type": "application/json", "x-forwarded-for": IP, cookie, ...headers }, body: json ? JSON.stringify(json) : undefined });
const cookieOf = (r) => (r.headers.getSetCookie?.() ?? []).map((c) => c.split(";")[0]).find((c) => c.startsWith("planning_session="));

// en-têtes de sécurité
const home = await req("/login");
const csp = home.headers.get("content-security-policy") ?? "";
ok(csp.includes("default-src 'self'") && csp.includes("frame-ancestors 'none'") && csp.includes("object-src 'none'"), "content security policy sent");
ok(home.headers.get("x-frame-options") === "DENY" && home.headers.get("cross-origin-opener-policy") === "same-origin", "frame and opener protections sent");

// session du site (accès de secours)
const site = cookieOf(await req("/api/auth/login", { method: "POST", json: { password: process.env.NUMORI_PASSWORD } }));
ok(!!site, "signed in");

// origine des requêtes
let r = await req("/api/teams", { method: "POST", cookie: site, json: { name: "Équipe CSRF", game: "Valorant" }, headers: { origin: "https://site-pirate.example" } });
ok(r.status === 403, "write from another site refused (403)");
ok(!(await (await req("/api/teams", { cookie: site })).json()).some((t) => t.name === "Équipe CSRF"), "nothing was created by the foreign request");
r = await req("/api/teams", { method: "POST", cookie: site, json: { name: "Équipe OK", game: "Valorant" }, headers: { origin: B } });
ok(r.status === 201, "write from numori itself accepted");
r = await req("/api/teams", { method: "POST", cookie: site, json: { name: "Équipe sans origine", game: "Valorant" } });
ok(r.status === 201, "write without Origin (non-browser client) accepted");
ok((await req("/api/teams", { cookie: site, headers: { origin: "https://site-pirate.example" } })).status === 200, "reads are not blocked by origin");
r = await req("/api/bot/reminders/1", { method: "POST", headers: { authorization: `Bearer ${process.env.NUMORI_BOT_KEY}`, origin: "https://ailleurs.example" } });
ok(r.status === 200, "bot (API key) not blocked by origin check");

// sessions révocables
const db = new DatabaseSync(process.env.NUMORI_DB);
const uid = Number(db.prepare("INSERT INTO users (workspace_id, email, name, role) VALUES (1, 'owner@test.fr', 'Owner', 'owner')").run().lastInsertRowid);
const exp = Date.now() + 3600e3;
const tok = (payload) => `planning_session=${payload}.${crypto.createHmac("sha256", SECRET).update(payload).digest("hex")}`;
const phoneA = tok(`u${uid}.${exp}`);
const phoneB = tok(`u${uid}.${exp + 1}`);
ok((await req("/api/teams", { cookie: phoneA })).status === 200 && (await req("/api/teams", { cookie: phoneB })).status === 200, "two devices signed in");
r = await req("/api/account/sessions", { method: "POST", cookie: phoneA, headers: { origin: B } });
const renewed = cookieOf(r);
ok(r.status === 200 && renewed && renewed !== phoneA, "sign out other devices: this device gets a new session");
ok((await req("/api/teams", { cookie: phoneB })).status === 401, "other device is signed out");
ok((await req("/api/teams", { cookie: phoneA })).status === 401, "old session of this device no longer works");
ok((await req("/api/teams", { cookie: renewed })).status === 200, "renewed session works");
const forged = tok(`u${uid}v99.${exp}`).replace(/.$/, "0");
ok((await req("/api/teams", { cookie: forged })).status === 401, "tampered session refused");
// mot de passe : les autres appareils sont déconnectés
const other = tok(`u${uid}v1.${exp + 5}`);
ok((await req("/api/teams", { cookie: other })).status === 200, "another device on the current version");
r = await req("/api/account", { method: "PATCH", cookie: renewed, json: { password: "un-nouveau-mot-de-passe" }, headers: { origin: B } });
const afterPwd = cookieOf(r);
ok(r.status === 200 && !!afterPwd, "password changed, this device stays signed in");
ok((await req("/api/teams", { cookie: other })).status === 401, "password change signs out the other devices");
ok((await req("/api/teams", { cookie: afterPwd })).status === 200, "new session after password change works");

// limite d'actions par minute et par IP (en dernier : elle bloque ensuite les écritures pendant une minute)
let limited = false;
for (let i = 0; i < 140 && !limited; i++) {
  const x = await req("/api/support/tickets", { method: "POST", cookie: site, json: { category: "BUG", title: `t${i}` }, headers: { "x-forwarded-for": "203.0.113.7" } });
  if (x.status === 429) limited = true;
}
ok(limited, "too many writes from one IP gets 429");
ok((await req("/api/teams", { cookie: site, headers: { "x-forwarded-for": "203.0.113.8" } })).status === 200, "another IP is not affected");
console.log(`\n${pass} ok, ${fail} fail`);
