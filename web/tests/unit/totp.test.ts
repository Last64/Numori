import assert from "node:assert/strict";
import { test } from "node:test";
import { checkTotp, newTotpSecret, totpCode } from "../../src/lib/totp.ts";

// secret de la norme RFC 6238 (« 12345678901234567890 » en base32) : les 6 derniers chiffres de ses exemples
const RFC = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";

test("codes de la norme TOTP", () => {
  assert.equal(totpCode(RFC, Math.floor(59 / 30)), "287082");
  assert.equal(totpCode(RFC, Math.floor(1111111109 / 30)), "081804");
  assert.equal(totpCode(RFC, Math.floor(2000000000 / 30)), "279037");
});

test("un code est accepté une fois, avec une période de marge", () => {
  const now = 1111111109 * 1000;
  const counter = checkTotp(RFC, "081804", 0, now);
  assert.equal(counter, Math.floor(1111111109 / 30));
  assert.equal(checkTotp(RFC, "081 804", 0, now), counter, "les espaces sont ignorés");
  assert.equal(checkTotp(RFC, "081804", counter!, now), null, "déjà utilisé");
  assert.equal(checkTotp(RFC, "081804", 0, now + 30_000), counter, "code d'il y a 30 s encore valable");
  assert.equal(checkTotp(RFC, "081804", 0, now + 90_000), null, "trop vieux");
  assert.equal(checkTotp(RFC, "000000", 0, now), null);
  assert.equal(checkTotp(RFC, "12345", 0, now), null);
  assert.equal(checkTotp(RFC, 81804, 0, now), null);
});

test("nouveau secret : 32 caractères base32, utilisable", () => {
  const s = newTotpSecret();
  assert.match(s, /^[A-Z2-7]{32}$/);
  assert.equal(checkTotp(s, totpCode(s, Math.floor(Date.now() / 30000))), Math.floor(Date.now() / 30000));
});
