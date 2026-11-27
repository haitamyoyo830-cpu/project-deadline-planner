// Page behavior: adding and ticking off milestones, the grouped list, and
// backup / restore. The rules live in core.js.
(() => {
  "use strict";

  const STORAGE_KEY = "project-deadline-planner.v1";
  const P = PlannerCore;
  const $ = (id) => document.getElementById(id);

  let state = { milestones: [] };
  let projectFilter = "";
  let editingId = null;
  let pendingRestore = null;
  let undo = null;
  let storageOk = true;

  const today = () => P.toISO(new Date());
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const shortDate = (iso) => {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" });
  };

  const BUCKETS = [
    ["overdue", "Overdue"],
    ["today", "Due today"],
    ["soon", "Due in the next 7 days"],
    ["later", "Later"],
    ["done", "Done"]
  ];

  // ---------- Storage ----------

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw !== null) state = P.parseStored(raw);
    } catch {
      storageOk = false;
      $("storage-alert").textContent = "Your saved plan could not be read, or this browser blocks saving. Nothing was changed. Restore a backup, or changes you make now won't be kept.";
      $("storage-alert").hidden = false;
    }
  }

  function save() {
    if (!storageOk) return;
    try { localStorage.setItem(STORAGE_KEY, P.serialize(state)); } catch {
      $("storage-alert").textContent = "Not saved: this browser's storage is full or turned off. Use Back up to keep a copy.";
      $("storage-alert").hidden = false;
    }
  }

  function commit(next, message, undoState) {
    state = next;
    save();
    undo = undoState || null;
    $("message").hidden = !message;
    $("message-text").textContent = message || "";
    $("undo-button").hidden = !undoState;
    render();
  }

  // ---------- Rendering ----------

  function item(m, now) {
    const status = P.statusOf(m, now);
    const when = m.done ? `Done${m.doneOn ? ` ${shortDate(m.doneOn)}` : ""} · deadline ${shortDate(m.due)}` : `${shortDate(m.due)} · <strong>${P.relativeLabel(m.due, now)}</strong>`;
    return `
      <li class="milestone is-${status}">
        <input type="checkbox" id="done-${esc(m.id)}" data-done="${esc(m.id)}" ${m.done ? "checked" : ""}>
        <div class="milestone-body">
          <label for="done-${esc(m.id)}" class="milestone-title">${esc(m.title)}</label>
          <p class="milestone-meta"><span class="project-name">${esc(m.project)}</span> · ${when}</p>
          ${m.notes ? `<p class="milestone-notes">${esc(m.notes)}</p>` : ""}
        </div>
        <span class="milestone-actions">
          <button type="button" class="button button--small" data-edit="${esc(m.id)}">Edit<span class="visually-hidden">: ${esc(m.title)}</span></button>
          <button type="button" class="button button--small button--danger" data-delete="${esc(m.id)}">Delete<span class="visually-hidden">: ${esc(m.title)}</span></button>
        </span>
      </li>`;
  }

  function render() {
    const now = today();
    const all = state.milestones;
    const names = [...new Set(all.map((m) => m.project))].sort((a, b) => a.localeCompare(b));
    if (projectFilter && !names.includes(projectFilter)) projectFilter = "";

    $("project-list").innerHTML = names.map((n) => `<option value="${esc(n)}"></option>`).join("");
    $("project-filter").innerHTML = '<option value="">All projects</option>' + names.map((n) => `<option value="${esc(n)}">${esc(n)}</option>`).join("");
    $("project-filter").value = projectFilter;

    const shown = projectFilter ? all.filter((m) => m.project === projectFilter) : all;
    const g = P.groups(shown, now);
    $("stat-overdue").textContent = g.overdue.length;
    $("stat-soon").textContent = g.today.length + g.soon.length;
    $("stat-later").textContent = g.later.length;
    $("stat-done").textContent = g.done.length;

    $("buckets").innerHTML = BUCKETS.filter(([key]) => g[key].length).map(([key, title]) => `
      <section class="bucket bucket--${key}" aria-label="${title}">
        <h3>${title} <span class="count">${g[key].length}</span></h3>
        <ul class="milestones">${g[key].map((m) => item(m, now)).join("")}</ul>
      </section>`).join("");

    $("empty").hidden = shown.length > 0;
    $("empty").textContent = "No milestones yet. Add your first deadline above, or Load demo.";

    const rows = P.projects(all);
    $("project-rows").innerHTML = rows.length ? rows.map((p) => {
      const pct = Math.round((p.done / p.total) * 100);
      return `<tr>
        <th scope="row">${esc(p.project)}</th>
        <td><span class="mini-progress" aria-hidden="true"><span style="width:${pct}%"></span></span> ${p.done} of ${p.total} done</td>
        <td>${p.next ? `${esc(p.next.title)} · ${shortDate(p.next.due)} <span class="hint">(${P.relativeLabel(p.next.due, now).toLowerCase()})</span>` : '<span class="badge badge--good">All done</span>'}</td>
      </tr>`;
    }).join("") : '<tr><td colspan="3" class="hint">Projects appear here when you add milestones.</td></tr>';
  }

  // ---------- Adding and editing ----------

  function showErrors(form, errors) {
    for (const el of form.querySelectorAll("[data-error]")) {
      el.textContent = errors[el.dataset.error] || "";
      const input = form.elements[el.dataset.error];
      if (input) input.setAttribute("aria-invalid", String(Boolean(errors[el.dataset.error])));
    }
    const first = Object.keys(errors)[0];
    if (first && form.elements[first]) form.elements[first].focus();
  }

  $("add-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.target;
    const { errors, milestone } = P.validate({ project: form.project.value, title: form.title.value, due: form.due.value });
    if (Object.keys(errors).length) return showErrors(form, errors);
    showErrors(form, {});
    form.title.value = "";
    commit({ milestones: [...state.milestones, milestone] }, `Added “${milestone.title}”: ${P.relativeLabel(milestone.due, today()).toLowerCase()}.`);
    form.title.focus();
  });

  function openEdit(id) {
    const m = state.milestones.find((x) => x.id === id);
    editingId = id;
    const form = $("edit-form");
    form.project.value = m.project;
    form.title.value = m.title;
    form.due.value = m.due;
    form.notes.value = m.notes;
    showErrors(form, {});
    $("edit-dialog").showModal();
  }

  $("edit-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.target;
    const old = state.milestones.find((x) => x.id === editingId);
    const { errors, milestone } = P.validate({ id: editingId, project: form.project.value, title: form.title.value, due: form.due.value, notes: form.notes.value, done: old.done, doneOn: old.doneOn });
    if (Object.keys(errors).length) return showErrors(form, errors);
    $("edit-dialog").close();
    commit({ milestones: state.milestones.map((x) => (x.id === editingId ? milestone : x)) }, "Milestone saved.");
  });

  $("buckets").addEventListener("change", (event) => {
    const box = event.target.closest("[data-done]");
    if (!box) return;
    const id = box.dataset.done;
    const before = state;
    const m = state.milestones.find((x) => x.id === id);
    commit({ milestones: state.milestones.map((x) => (x.id === id ? { ...x, done: box.checked, doneOn: box.checked ? today() : null } : x)) },
      box.checked ? `Done: “${m.title}”.` : `Reopened “${m.title}”.`, before);
    const again = document.querySelector(`[data-done="${CSS.escape(id)}"]`);
    if (again) again.focus();
  });

  $("buckets").addEventListener("click", (event) => {
    const edit = event.target.closest("[data-edit]");
    const del = event.target.closest("[data-delete]");
    if (edit) openEdit(edit.dataset.edit);
    if (del) {
      const m = state.milestones.find((x) => x.id === del.dataset.delete);
      const before = state;
      commit({ milestones: state.milestones.filter((x) => x.id !== m.id) }, `Deleted “${m.title}”.`, before);
    }
  });

  $("project-filter").addEventListener("change", (event) => { projectFilter = event.target.value; render(); });
  $("undo-button").addEventListener("click", () => { if (undo) commit(undo, "Undone."); });

  $("demo-button").addEventListener("click", () => {
    const before = state;
    commit({ milestones: window.makeDemoMilestones(today(), P.addDays) }, "Loaded three fictional projects. Click Undo to go back to your own plan.", before);
  });

  // ---------- Backup and restore ----------

  $("backup-button").addEventListener("click", () => {
    if (!state.milestones.length) {
      $("message").hidden = false;
      $("message-text").textContent = "There’s nothing to back up yet.";
      $("undo-button").hidden = true;
      return;
    }
    const blob = new Blob([P.toBackup(state)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `deadline-plan-${today()}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    $("message").hidden = false;
    $("message-text").textContent = `Backed up ${state.milestones.length} milestones. Keep the file somewhere safe.`;
    $("undo-button").hidden = true;
  });

  $("restore-button").addEventListener("click", () => $("restore-input").click());

  $("restore-input").addEventListener("change", (event) => {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      $("message").hidden = false;
      $("message-text").textContent = "That file is over 5 MB, so it isn’t a backup from this planner.";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        pendingRestore = P.parseBackup(String(reader.result));
      } catch (error) {
        $("message").hidden = false;
        $("message-text").textContent = error.message;
        $("undo-button").hidden = true;
        return;
      }
      const merged = P.merge(state.milestones, pendingRestore.milestones);
      $("restore-summary").textContent = `${file.name}: ${pendingRestore.milestones.length} milestones. ${merged.added} new, ${merged.skipped} already in your plan.`;
      $("restore-add").textContent = merged.added ? `Add ${merged.added} new` : "Nothing new to add";
      $("restore-add").disabled = merged.added === 0;
      $("restore-dialog").showModal();
    };
    reader.readAsText(file);
  });

  $("restore-add").addEventListener("click", () => {
    const before = state;
    const merged = P.merge(state.milestones, pendingRestore.milestones);
    $("restore-dialog").close();
    commit({ milestones: merged.milestones }, `Restored ${merged.added} milestones from the backup.`, before);
  });

  $("restore-replace").addEventListener("click", () => {
    const before = state;
    $("restore-dialog").close();
    commit({ milestones: pendingRestore.milestones }, `Replaced your plan with the backup (${pendingRestore.milestones.length} milestones). Click Undo to go back.`, before);
  });

  for (const button of document.querySelectorAll("[data-close]")) button.addEventListener("click", () => button.closest("dialog").close());
  window.addEventListener("storage", (event) => { if (event.key === STORAGE_KEY) { load(); render(); } });

  $("add-form").due.value = P.addDays(today(), 7);
  load();
  render();
})();
