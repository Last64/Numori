import assert from "node:assert/strict";
import { test } from "node:test";
import { suggestSlots, type Slot } from "../../src/lib/heatmap.ts";

const players = [1, 2, 3, 4, 5].map((id) => ({ id, name: `P${id}`, is_sub: 0 })).concat([{ id: 6, name: "Sub", is_sub: 1 }]);
function build() {
  const slots: Slot[] = [];
  const set = (ids: number[], day: number, from: number, to: number, status: "YES" | "MAYBE" | "NO" = "YES") => {
    for (const player_id of ids) for (let slot = from; slot < to; slot++) slots.push({ player_id, day, slot, status });
  };
  set([1, 2, 3, 4, 5], 2, 4, 8);
  set([1, 2, 3, 4], 0, 2, 8);
  set([5], 0, 2, 8, "MAYBE");
  set([1, 2, 3], 4, 0, 6);
  set([1], 5, 0, 12);
  return { slots, set };
}
const none = () => false;

test("full lineup first, then uncertain, then short", () => {
  const r = suggestSlots({ slots: build().slots, players, required: 5, length: 4, isBlocked: none });
  assert.equal(r[0].day, 2);
  assert.equal(r[0].level, "full");
  assert.equal(r[1].level, "maybe");
  assert.deepEqual(r[1].uncertain, ["P5"]);
  assert.ok(r.some((s) => s.day === 4 && s.level === "short" && s.missing === 2));
  assert.ok(!r.some((s) => s.day === 5), "more than 2 missing is dropped");
});

test("suggestions never overlap", () => {
  const r = suggestSlots({ slots: build().slots, players, required: 5, length: 2, isBlocked: none });
  for (const a of r) for (const b of r) if (a !== b && a.day === b.day) assert.ok(a.to <= b.from || b.to <= a.from);
});

test("blocked slots and too-long durations are skipped", () => {
  const { slots } = build();
  assert.ok(!suggestSlots({ slots, players, required: 5, length: 4, isBlocked: (d, s) => d === 2 && s === 5 }).some((s) => s.day === 2 && s.level === "full"));
  assert.ok(!suggestSlots({ slots, players, required: 5, length: 6, isBlocked: none }).some((s) => s.day === 2 && s.level === "full"));
});

test("no dispos, no suggestion", () => {
  assert.equal(suggestSlots({ slots: [], players, required: 5, length: 4, isBlocked: none }).length, 0);
});
