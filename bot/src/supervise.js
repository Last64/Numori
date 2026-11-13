// Lance le bot et le relance s'il s'arrête sur une erreur (coupure réseau, Discord indisponible…)
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const entry = fileURLToPath(new URL("./index.js", import.meta.url));
const STABLE_MS = 5 * 60_000;
let delay = 5_000;

function start() {
  const startedAt = Date.now();
  const child = spawn(process.execPath, ["--env-file=.env", entry], { stdio: "inherit" });
  child.on("exit", (code, signal) => {
    // code 2 : configuration manquante, relancer ne servirait à rien
    if (code === 0 || code === 2 || signal === "SIGINT" || signal === "SIGTERM") return process.exit(code ?? 0);
    // après 5 min sans problème, le délai repart de 5 s ; sinon il double à chaque arrêt, jusqu'à 1 min
    if (Date.now() - startedAt > STABLE_MS) delay = 5_000;
    console.error(`Le bot s'est arrêté (code ${code}). Redémarrage dans ${delay / 1000} s…`);
    setTimeout(start, delay);
    delay = Math.min(delay * 2, 60_000);
  });
  for (const sig of ["SIGINT", "SIGTERM"]) process.once(sig, () => child.kill(sig));
}

start();
