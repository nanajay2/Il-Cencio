// Logica pura dei promemoria giornalieri, separata dal cron per poterla
// simulare senza database né push (vedi dailyReminders.sim.js).

function daysBetween(from, to) {
  return Math.round((new Date(to + 'T12:00:00Z') - new Date(from + 'T12:00:00Z')) / 86400000);
}

// Chi riceve il promemoria oggi e con quale testo: solo chi l'ha attivato e ha
// ancora stanze non fatte nel turno in corso. Il primo e l'ultimo giorno del
// turno non parte, perché arrivano già gli avvisi di inizio e fine turno.
export function dailyReminderMessages(week, today, enabledUserIds) {
  if (!week || today <= week.start || today >= week.end) return [];

  const pending = new Map();
  for (const a of week.assignments) {
    if (a.done || !enabledUserIds.has(a.userId)) continue;
    if (!pending.has(a.userId)) pending.set(a.userId, []);
    pending.get(a.userId).push(a.roomName);
  }

  const left = daysBetween(today, week.end);
  const when = left === 1 ? 'manca 1 giorno' : `mancano ${left} giorni`;
  return [...pending.entries()].map(([userId, roomNames]) => ({
    userId,
    payload: {
      title: 'Promemoria turno',
      body: `Ti resta da fare ${roomNames.join(', ')}: ${when} alla fine del turno.`,
      url: '/',
    },
  }));
}
