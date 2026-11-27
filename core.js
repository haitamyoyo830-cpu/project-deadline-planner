// Project Deadline Planner rules: milestone dates, "due soon" groups, project
// progress, validation, and backup files. No page code, so Node can test it.
const PlannerCore = (() => {
  "use strict";

  const APP_ID = "project-deadline-planner";
  const SOON_DAYS = 7;

  // ---------- Dates (local calendar days as YYYY-MM-DD) ----------

  const pad = (n) => String(n).padStart(2, "0");
  const toISO = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  function isISODate(text) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(text || "")) return false;
    const [y, m, d] = text.split("-").map(Number);
    const date = new Date(y, m - 1, d);
    return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
  }
  function addDays(iso, days) {
    const [y, m, d] = iso.split("-").map(Number);
    return toISO(new Date(y, m - 1, d + days));
  }
  function daysUntil(iso, today) {
    const [y1, m1, d1] = today.split("-").map(Number);
    const [y2, m2, d2] = iso.split("-").map(Number);
    return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
  }
  function relativeLabel(iso, today) {
    const days = daysUntil(iso, today);
    if (days === 0) return "Due today";
    if (days === 1) return "Due tomorrow";
    if (days > 1) return `In ${days} days`;
    if (days === -1) return "1 day late";
    return `${-days} days late`;
  }

  // ---------- Groups ----------

  // "done", "overdue", "today", "soon" (next 7 days), or "later"
  function statusOf(milestone, today) {
    if (milestone.done) return "done";
    const days = daysUntil(milestone.due, today);
    if (days < 0) return "overdue";
    if (days === 0) return "today";
    if (days <= SOON_DAYS) return "soon";
    return "later";
  }

  function groups(milestones, today) {
    const result = { overdue: [], today: [], soon: [], later: [], done: [] };
    for (const m of milestones) result[statusOf(m, today)].push(m);
    const byDue = (a, b) => a.due.localeCompare(b.due) || a.project.localeCompare(b.project) || a.title.localeCompare(b.title);
    for (const key of ["overdue", "today", "soon", "later"]) result[key].sort(byDue);
    result.done.sort((a, b) => (b.doneOn || b.due).localeCompare(a.doneOn || a.due));
    return result;
  }

  // One line per project: progress and the next open milestone.
  function projects(milestones) {
    const map = new Map();
    for (const m of milestones) {
      if (!map.has(m.project)) map.set(m.project, { project: m.project, total: 0, done: 0, next: null });
      const p = map.get(m.project);
      p.total += 1;
      if (m.done) p.done += 1;
      else if (!p.next || m.due < p.next.due) p.next = m;
    }
    return [...map.values()].sort((a, b) => {
      if (!a.next || !b.next) return a.next ? -1 : b.next ? 1 : a.project.localeCompare(b.project);
      return a.next.due.localeCompare(b.next.due);
    });
  }

  // ---------- Validation ----------

  const newId = () => Math.random().toString(16).slice(2, 10) + Date.now().toString(16).slice(-6);
  const clean = (value, max) => String(value ?? "").trim().replace(/\s+/g, " ").slice(0, max);

  function validate(input) {
    const errors = {};
    const project = clean(input.project, 80);
    const title = clean(input.title, 160);
    if (!project) errors.project = "Enter the project name.";
    if (!title) errors.title = "Enter the milestone, for example “First draft to client”.";
    if (!isISODate(input.due)) errors.due = "Choose the deadline.";
    return {
      errors,
      milestone: { id: input.id || newId(), project, title, due: input.due, notes: String(input.notes ?? "").trim().slice(0, 1000), done: Boolean(input.done), doneOn: input.done ? input.doneOn || null : null }
    };
  }

  function validMilestone(m) {
    return m && typeof m.id === "string" && typeof m.project === "string" && m.project.trim() && typeof m.title === "string" && m.title.trim()
      && isISODate(m.due) && typeof m.done === "boolean";
  }
  const tidy = (m) => ({ id: m.id, project: m.project, title: m.title, due: m.due, notes: typeof m.notes === "string" ? m.notes : "", done: m.done, doneOn: isISODate(m.doneOn) ? m.doneOn : null });

  // ---------- Saved data and backups ----------

  const serialize = (state) => JSON.stringify({ version: 1, milestones: state.milestones });

  function parseStored(text) {
    const data = JSON.parse(text);
    if (!data || data.version !== 1 || !Array.isArray(data.milestones) || !data.milestones.every(validMilestone)) throw new Error("Unrecognized data");
    return { milestones: data.milestones.map(tidy) };
  }

  function toBackup(state, now = new Date()) {
    return JSON.stringify({ app: APP_ID, version: 1, exportedAt: now.toISOString(), milestones: state.milestones }, null, 2) + "\n";
  }

  // Returns { milestones } or throws an Error with a message for the person.
  function parseBackup(text) {
    let data;
    try { data = JSON.parse(text); } catch { throw new Error("This file isn’t a backup from this planner. It isn’t valid JSON."); }
    if (!data || data.app !== APP_ID || data.version !== 1 || !Array.isArray(data.milestones)) {
      throw new Error("This file isn’t a backup from Project Deadline Planner.");
    }
    const bad = data.milestones.findIndex((m) => !validMilestone(m));
    if (bad !== -1) throw new Error(`Milestone ${bad + 1} in this backup is incomplete, so nothing was restored.`);
    return { milestones: data.milestones.map(tidy) };
  }

  // Adds incoming milestones that aren't already in the plan (same id, or same project, title, and date).
  function merge(existing, incoming) {
    const key = (m) => `${m.project.toLowerCase()}|${m.title.toLowerCase()}|${m.due}`;
    const ids = new Set(existing.map((m) => m.id));
    const keys = new Set(existing.map(key));
    const fresh = incoming.filter((m) => !ids.has(m.id) && !keys.has(key(m)));
    return { milestones: [...existing, ...fresh], added: fresh.length, skipped: incoming.length - fresh.length };
  }

  return { APP_ID, SOON_DAYS, toISO, isISODate, addDays, daysUntil, relativeLabel, statusOf, groups, projects, validate, serialize, parseStored, toBackup, parseBackup, merge };
})();

if (typeof module !== "undefined") module.exports = PlannerCore;
