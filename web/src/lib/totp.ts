import crypto from "node:crypto";

/**
 * Codes à 6 chiffres des applis d'authentification (Google Authenticator, Authy, 1Password…), norme TOTP (RFC 6238) :
 * un secret partagé, un nouveau code toutes les 30 secondes. On accepte le code d'avant et celui d'après
 * (horloge du téléphone un peu décalée), et jamais deux fois le même (voir `last`).
 */

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const STEP = 30;

function base32(buf: Buffer) {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

function unbase32(s: string) {
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const c of s.replace(/[\s=]/g, "").toUpperCase()) {
    const i = ALPHABET.indexOf(c);
    if (i < 0) continue;
    value = (value << 5) | i;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

/** Nouveau secret (160 bits, la taille habituelle), en base32 comme l'attendent les applis */
export const newTotpSecret = () => base32(crypto.randomBytes(20));

export function totpCode(secret: string, counter: number) {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const h = crypto.createHmac("sha1", unbase32(secret)).update(msg).digest();
  const o = h[h.length - 1] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

/**
 * Vérifie un code. Renvoie le compteur (période de 30 s) du code accepté, à enregistrer pour ne plus l'accepter,
 * ou null. `last` : le compteur du dernier code utilisé par ce compte.
 */
export function checkTotp(secret: string, code: unknown, last = 0, now = Date.now()): number | null {
  const clean = typeof code === "string" ? code.replace(/\s/g, "") : "";
  if (!/^\d{6}$/.test(clean)) return null;
  const current = Math.floor(now / 1000 / STEP);
  for (const c of [current - 1, current, current + 1]) {
    if (c <= last) continue;
    if (crypto.timingSafeEqual(Buffer.from(totpCode(secret, c)), Buffer.from(clean))) return c;
  }
  return null;
}

/** Lien que les applis comprennent (touché sur le téléphone, il ouvre l'appli avec le compte prêt à ajouter) */
export const totpUri = (secret: string, email: string) =>
  `otpauth://totp/${encodeURIComponent(`Numori:${email}`)}?secret=${secret}&issuer=Numori&algorithm=SHA1&digits=6&period=${STEP}`;
