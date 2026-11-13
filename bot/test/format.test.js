import assert from "node:assert/strict";
import { test } from "node:test";
import { reminderMessage } from "../src/format.js";

const event = {
  id: 7,
  type: "SCRIM",
  title: "Scrim vs Nova",
  start_at: "2026-11-20T19:00:00.000Z",
  end_at: "2026-11-20T21:00:00.000Z",
  opponent: "Nova",
  location: null,
  notes: null,
  team: { name: "Équipe A", discord_channel_id: "123" },
  facts: [
    { label: "Maps", value: "Ascent, Lotus" },
    { label: "Format", value: "BO3" },
  ],
  called: [
    { name: "Kaze", discord_id: "111111111111111111" },
    { name: "Brume", discord_id: null },
  ],
  pending: ["Brume"],
};

test("pings only linked convened players, names the others", () => {
  const m = reminderMessage(event);
  assert.match(m.content, /^<@111111111111111111>\n/);
  assert.deepEqual(m.allowedMentions, { users: ["111111111111111111"] });
  assert.match(m.content, /Aussi convoqués : Brume/);
  assert.match(m.content, /\*\*Scrim\*\* <t:\d+:R> : Scrim vs Nova/);
});

test("shows time, opponent and maps", () => {
  const e = reminderMessage(event).embeds[0].toJSON();
  const fields = Object.fromEntries(e.fields.map((f) => [f.name, f.value]));
  assert.equal(fields.Maps, "Ascent, Lotus");
  assert.equal(fields.Format, "BO3");
  assert.equal(fields.Adversaire, "Nova");
  assert.equal(fields["Pas encore répondu"], "Brume");
  assert.match(e.description, /<t:\d+:F> - <t:\d+:t>/);
});

test("no one linked: nobody is pinged", () => {
  const m = reminderMessage({ ...event, called: [{ name: "Brume", discord_id: null }] });
  assert.deepEqual(m.allowedMentions, { users: [] });
  assert.ok(!m.content.includes("<@"));
});
