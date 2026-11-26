// Tests de bout en bout : une copie du site sur une base vide, toutes les vérifications, puis ménage.
//   npm run test:e2e              (tout)
//   npm run test:e2e -- competition (une suite ; discord seulement sur une base vide)
// Les clés sont fausses et la base est temporaire : rien ne touche aux vraies données ni à Discord ou Google.
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(new URL("../package.json", import.meta.url)));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "numori-tests-"));
const port = 3199;
const env = {
  NUMORI_URL: `http://localhost:${port}`,
  NUMORI_DB: path.join(dir, "planning.db"),
  NUMORI_SECRET: "tests-" + "x".repeat(40),
  NUMORI_PASSWORD: "mot-de-passe-de-test",
  NUMORI_BOT_KEY: "cle-bot-de-test",
};

// certificat jetable pour le faux service de notifications (si openssl est disponible)
try {
  execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", path.join(dir, "key.pem"), "-out", path.join(dir, "cert.pem"), "-days", "1", "-subj", "/CN=localhost"], { stdio: "ignore" });
  env.NUMORI_MOCK_KEY = path.join(dir, "key.pem");
  env.NUMORI_MOCK_CERT = path.join(dir, "cert.pem");
} catch {}

const server = spawn(process.execPath, [path.join(root, "node_modules/next/dist/bin/next"), "dev", "-p", String(port)], {
  cwd: root,
  stdio: "ignore",
  env: {
    ...process.env,
    DATABASE_PATH: env.NUMORI_DB,
    SESSION_SECRET: env.NUMORI_SECRET,
    MANAGER_PASSWORD: env.NUMORI_PASSWORD,
    NUMORI_ADMIN_EMAILS: "admin@tests.fr",
    BOT_API_KEY: env.NUMORI_BOT_KEY,
    DISCORD_CLIENT_ID: "123456789012345678",
    DISCORD_CLIENT_SECRET: "faux",
    GOOGLE_CLIENT_ID: "faux",
    GOOGLE_CLIENT_SECRET: "faux",
    PUBLIC_URL: env.NUMORI_URL,
    DISCORD_TOKEN: "",
    HENRIK_API_KEY: "",
    ANTHROPIC_API_KEY: "",
    // le faux service de notifications a un certificat jetable
    NODE_TLS_REJECT_UNAUTHORIZED: "0",
  },
});

let failed = 0;
let exited = false;
server.on("exit", () => (exited = true));
try {
  let up = false;
  for (let i = 0; i < 180 && !up && !exited; i++) {
    try {
      // /api/health ouvre la base : les tables existent avant que les suites y écrivent
      up = (await fetch(`${env.NUMORI_URL}/api/health`)).ok;
    } catch {}
    if (!up) await new Promise((r) => setTimeout(r, 1000));
  }
  if (!up) {
    console.log("La copie de test n'a pas démarré. Un autre « next dev » tourne peut-être déjà dans ce dossier : arrête-le, puis relance.");
    process.exitCode = 1;
    throw new Error("serveur de test absent");
  }
  // l'ordre compte : discord attend une base vide, security finit par saturer la limite d'actions
  const all = ["discord", "spaces", "features", "competition", "pages", "security"];
  const only = process.argv.slice(2).filter((s) => all.includes(s));
  for (const suite of only.length ? only : all) {
    console.log(`\n=== ${suite}`);
    try {
      const out = execFileSync(process.execPath, [path.join(root, "tests/e2e", `${suite}.mjs`)], { env: { ...process.env, ...env }, encoding: "utf8" });
      process.stdout.write(out.split("\n").filter((l) => !/ExperimentalWarning|--trace-warnings/.test(l)).join("\n"));
      if (/\bFAIL\b/.test(out) || !/ 0 fail/.test(out)) failed++;
    } catch (err) {
      failed++;
      console.log(String(err.stdout ?? ""), String(err.stderr ?? err.message));
    }
  }
} finally {
  server.kill();
  if (process.platform === "win32") {
    try {
      execFileSync("taskkill", ["/pid", String(server.pid), "/T", "/F"], { stdio: "ignore" });
    } catch {}
  }
  await new Promise((r) => setTimeout(r, 1500));
  fs.rmSync(dir, { recursive: true, force: true });
}
console.log(failed ? `\n${failed} suite(s) en échec` : "\nTout est bon");
process.exit(failed ? 1 : 0);
