import assert from "node:assert/strict";
import { test } from "node:test";
import { advance, buildDouble, buildGroups, groupStandings, matchLabel, progress, winnerOf, type Participant, type TMatch, type TournamentFormat } from "../../src/lib/tournamentModel.ts";

const teams = (n: number): Participant[] => Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}`, name: `T${i + 1}`, ours: false }));
const strength = (id: string | null) => -Number(id?.slice(1) ?? 99);

/** Joue tout le tournoi : la meilleure tête de série gagne toujours, sauf `upset` (id de match) où c'est l'inverse */
function playAll(t: { format: TournamentFormat; participants: Participant[]; matches: TMatch[] }, upsets: string[] = []) {
  for (let guard = 0; guard < 500; guard++) {
    const next = t.matches.find((m) => !m.bye && m.a && m.b && m.sa === null);
    if (!next) break;
    let aWins = strength(next.a) > strength(next.b);
    if (upsets.includes(next.id)) aWins = !aWins;
    t.matches = advance({ ...t, matches: t.matches.map((m) => (m.id === next.id ? { ...m, sa: aWins ? 2 : 0, sb: aWins ? 0 : 2 } : m)) });
  }
  return t;
}

test("double elimination with 8 teams has 2n-2 matches and the best seed wins", () => {
  const participants = teams(8);
  const t = playAll({ format: "double", participants, matches: buildDouble(participants) });
  assert.equal(t.matches.length, 14);
  assert.equal(t.matches.filter((m) => m.bracket === "L").length, 6);
  assert.equal(progress(t).champion, "T1");
  assert.equal(progress(t).played, 14);
});

test("a team that loses once can still win through the losers bracket", () => {
  const participants = teams(4);
  // T1 perd son premier match, puis remonte tout le tableau des perdants
  const t = playAll({ format: "double", participants, matches: buildDouble(participants) }, ["w0m0"]);
  const gf = t.matches.find((m) => m.bracket === "F")!;
  assert.ok(gf.a && gf.b && [gf.a, gf.b].includes("p1"), "T1 reaches the grand final");
  assert.equal(progress(t).champion, "T1");
  const lFinal = t.matches.filter((m) => m.bracket === "L").at(-1)!;
  assert.equal(matchLabel(t, lFinal), "Finale des perdants");
});

test("double elimination with byes (6 teams) finishes without empty matches", () => {
  const participants = teams(6);
  const t = playAll({ format: "double", participants, matches: buildDouble(participants) });
  assert.equal(progress(t).champion, "T1");
  assert.ok(t.matches.every((m) => m.bye || (m.sa !== null && m.sb !== null)), "every real match was played");
  // 6 équipes : 5 défaites pour éliminer, plus 1 pour le vainqueur du tableau des perdants
  assert.equal(t.matches.filter((m) => !m.bye).length, 10);
});

test("changing an early result resets the matches that depended on it", () => {
  const participants = teams(4);
  let t = playAll({ format: "double", participants, matches: buildDouble(participants) });
  const before = t.matches.find((m) => m.bracket === "F")!;
  assert.ok(before.sa !== null);
  t = { ...t, matches: advance({ ...t, matches: t.matches.map((m) => (m.id === "w0m0" ? { ...m, sa: 0, sb: 2 } : m)) }) };
  const after = t.matches.find((m) => m.bracket === "F")!;
  assert.equal(after.sa, null, "grand final cleared");
  assert.equal(winnerOf(t.matches.find((m) => m.id === "w0m0")!), "p4");
});

test("groups: snake seeding, then crossed playoff between group winners and runners-up", () => {
  const built = buildGroups(teams(8), 2, 2);
  assert.deepEqual(
    built.participants.map((p) => p.group),
    [0, 1, 1, 0, 0, 1, 1, 0],
  );
  assert.equal(built.matches.filter((m) => m.bracket === "G").length, 12);
  assert.equal(built.matches.filter((m) => m.bracket === "P").length, 3);
  const semis = built.matches.filter((m) => m.bracket === "P" && m.round === 0);
  assert.ok(semis.every((m) => m.a === null && m.b === null), "playoff waits for the groups");

  const t = playAll({ format: "groups", ...built });
  const A = groupStandings(t, 0).map((s) => s.name);
  const B = groupStandings(t, 1).map((s) => s.name);
  assert.deepEqual(A.slice(0, 2), ["T1", "T4"]);
  assert.deepEqual(B.slice(0, 2), ["T2", "T3"]);
  const semisDone = t.matches.filter((m) => m.bracket === "P" && m.round === 0);
  // 1er A contre 2e B, 1er B contre 2e A
  assert.deepEqual(semisDone.map((m) => [m.a, m.b].sort()), [["p1", "p3"], ["p2", "p4"]]);
  assert.equal(progress(t).champion, "T1");
  assert.equal(matchLabel(t, t.matches.find((m) => m.bracket === "G" && m.group === 1)!), "Poule B, journée 1");
});

test("groups of unequal size: a missing qualifier gives a bye", () => {
  const built = buildGroups(teams(5), 2, 3);
  const t = playAll({ format: "groups", ...built });
  assert.equal(progress(t).champion, "T1");
  assert.ok(t.matches.filter((m) => m.bracket === "P").some((m) => m.bye), "the empty playoff slot is a bye");
});
