import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyDraft, lockedChampions, parsePool, sanitizeDraft, sanitizePool } from "../../src/lib/draftModel.ts";

test("an old single draft becomes the first tab of a book", () => {
  const old = { blueName: "Nous", redName: "Eux", bans: { blue: ["Ahri"], red: [] }, picks: { blue: ["Garen"], red: ["Ahri"] }, notes: "plan" };
  const book = sanitizeDraft(old);
  assert.equal(book.tabs.length, 1);
  assert.equal(book.fearless, false);
  const t = book.tabs[0];
  assert.equal(t.blueName, "Nous");
  assert.equal(t.bans.blue[0], "Ahri");
  assert.equal(t.picks.blue[0], "Garen");
  // un champion déjà banni ne peut pas être pris aussi
  assert.equal(t.picks.red[0], null);
  assert.deepEqual(t.lanes.blue, ["top", "jungle", "mid", "adc", "support"]);
  assert.equal(t.notes, "plan");
});

test("tabs keep game, side, lanes and players; junk is dropped", () => {
  const book = sanitizeDraft({
    fearless: true,
    tabs: [{ name: "Game 1", game: 9, us: "red", played: true, lanes: { blue: ["mid", "nope"] }, players: { red: [3, -1, "x"] } }],
  });
  const t = book.tabs[0];
  assert.equal(book.fearless, true);
  assert.equal(t.game, 5);
  assert.equal(t.us, "red");
  assert.equal(t.played, true);
  assert.equal(t.lanes.blue[0], "mid");
  assert.equal(t.lanes.blue[1], null);
  assert.deepEqual(t.players.red, [3, null, null, null, null]);
});

test("fearless locks picks of played earlier games only", () => {
  const g1 = { ...emptyDraft("A", "B", { game: 1 }), played: true };
  g1.picks.blue[0] = "Ahri";
  g1.picks.red[0] = "Zed";
  g1.bans.blue[0] = "Yasuo";
  const g1b = { ...emptyDraft("A", "B", { game: 1 }), played: false };
  g1b.picks.blue[0] = "Lux";
  const g2 = emptyDraft("A", "B", { game: 2 });
  const book = { fearless: true, tabs: [g1, g1b, g2] };
  assert.deepEqual([...lockedChampions(book, g2)].sort(), ["Ahri", "Zed"]);
  assert.equal(lockedChampions(book, g1).size, 0);
  assert.equal(lockedChampions({ ...book, fearless: false }, g2).size, 0);
});

test("pools keep valid champions once, with a tier", () => {
  const pool = sanitizePool([{ c: "Ahri", t: 2 }, { c: "Ahri", t: 1 }, { c: "bad id!", t: 1 }, { c: "Lux", t: 7 }]);
  assert.deepEqual(pool, [
    { c: "Ahri", t: 2 },
    { c: "Lux", t: 1 },
  ]);
  assert.deepEqual(parsePool("not json"), []);
  assert.deepEqual(parsePool(null), []);
});
