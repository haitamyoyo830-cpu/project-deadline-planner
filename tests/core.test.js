const test = require("node:test");
const assert = require("node:assert");
const P = require("../core.js");

const m = (id, due, over = {}) => ({ id, project: "Demo", title: `M${id}`, due, notes: "", done: false, doneOn: null, ...over });

test("groups milestones by how soon they are due", () => {
  const g = P.groups([m("1", "2026-03-01"), m("2", "2026-03-10"), m("3", "2026-03-15"), m("4", "2026-03-20"), m("5", "2026-03-01", { done: true })], "2026-03-10");
  assert.deepStrictEqual(Object.fromEntries(Object.entries(g).map(([k, v]) => [k, v.map((x) => x.id)])), { overdue: ["1"], today: ["2"], soon: ["3"], later: ["4"], done: ["5"] });
});

test("labels relative dates", () => {
  assert.strictEqual(P.relativeLabel("2026-03-10", "2026-03-10"), "Due today");
  assert.strictEqual(P.relativeLabel("2026-03-11", "2026-03-10"), "Due tomorrow");
  assert.strictEqual(P.relativeLabel("2026-03-15", "2026-03-10"), "In 5 days");
  assert.strictEqual(P.relativeLabel("2026-03-07", "2026-03-10"), "3 days late");
});

test("summarizes projects with their next deadline", () => {
  const rows = P.projects([m("1", "2026-03-20"), m("2", "2026-03-12"), m("3", "2026-03-01", { done: true }), m("4", "2026-03-01", { project: "Other", done: true })]);
  assert.deepStrictEqual(rows.map((r) => [r.project, r.done, r.total, r.next && r.next.id]), [["Demo", 1, 3, "2"], ["Other", 1, 1, null]]);
});

test("validates milestones", () => {
  assert.deepStrictEqual(Object.keys(P.validate({ project: "", title: " ", due: "2026-02-30" }).errors).sort(), ["due", "project", "title"]);
});

test("backs up and restores, merging without duplicates", () => {
  const state = { milestones: [m("1", "2026-03-01"), m("2", "2026-03-05")] };
  const backup = P.toBackup(state, new Date("2026-03-01T10:00:00Z"));
  const restored = P.parseBackup(backup);
  assert.deepStrictEqual(restored, state);
  const merged = P.merge([m("1", "2026-03-01")], [...restored.milestones, m("9", "2026-03-01", { title: "M1" })]);
  assert.deepStrictEqual([merged.added, merged.skipped], [1, 2]);
});

test("rejects files that aren't planner backups", () => {
  assert.throws(() => P.parseBackup("not json"), /isn’t valid JSON/);
  assert.throws(() => P.parseBackup('{"app":"other","version":1,"milestones":[]}'), /isn’t a backup/);
  assert.throws(() => P.parseBackup(JSON.stringify({ app: P.APP_ID, version: 1, milestones: [{ id: "x" }] })), /Milestone 1/);
});
