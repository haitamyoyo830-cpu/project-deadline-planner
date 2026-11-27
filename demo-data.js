// Fictional demo projects. Dates are relative to today, so the demo always
// shows something overdue, due soon, later, and done.
window.makeDemoMilestones = (today, addDays) => {
  const m = (id, project, title, days, done = false, notes = "") => ({
    id: `demo-${id}`, project, title, due: addDays(today, days), notes, done, doneOn: done ? addDays(today, days) : null
  });
  return [
    m(1, "Demo: Juniper Street Bakery website", "Site plan approved", -12, true),
    m(2, "Demo: Juniper Street Bakery website", "Homepage design to client", -2, false, "DEMO DATA. Waiting on final photos."),
    m(3, "Demo: Juniper Street Bakery website", "Online ordering live for testing", 4),
    m(4, "Demo: Juniper Street Bakery website", "Launch", 18, false, "DEMO DATA. Launch before the holiday menu."),
    m(5, "Demo: Harbor Light Yoga booking page", "Booking form draft", 0),
    m(6, "Demo: Harbor Light Yoga booking page", "Client review call", 6),
    m(7, "Demo: Okoro Garden Design portfolio", "Collect project photos", -20, true),
    m(8, "Demo: Okoro Garden Design portfolio", "Portfolio pages first draft", 11)
  ];
};
