// Sauvegarde de la base SQLite, sans arrêter le site.
//   node scripts/backup.mjs                 une copie dans BACKUP_DIR, puis une par jour (service « backup » du serveur)
//   node scripts/backup.mjs --once FICHIER  une seule copie vers FICHIER (pour déménager la base sur le serveur)
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const source = process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "planning.db");
const dir = process.env.BACKUP_DIR ?? path.join(path.dirname(source), "backups");
const keep = Number(process.env.BACKUP_KEEP) || 14;

function copyTo(target) {
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.rmSync(target, { force: true });
  const conn = new DatabaseSync(source, { readOnly: true });
  // VACUUM INTO : copie cohérente même pendant que le site écrit, journal WAL compris
  conn.exec(`VACUUM INTO '${target.replaceAll("'", "''")}'`);
  conn.close();
  console.log(`Sauvegarde : ${target}`);
}

function daily() {
  try {
    if (!fs.existsSync(source)) return console.log("Pas encore de base à sauvegarder");
    copyTo(path.join(dir, `planning-${new Date().toISOString().slice(0, 10)}.db`));
    const old = fs.readdirSync(dir).filter((f) => /^planning-\d{4}-\d{2}-\d{2}\.db$/.test(f)).sort().slice(0, -keep);
    for (const f of old) fs.rmSync(path.join(dir, f));
  } catch (err) {
    console.error("Sauvegarde ratée :", err.message);
  }
}

const i = process.argv.indexOf("--once");
if (i !== -1) {
  copyTo(path.resolve(process.argv[i + 1] ?? "planning-export.db"));
} else {
  daily();
  setInterval(daily, 24 * 3600 * 1000);
}
