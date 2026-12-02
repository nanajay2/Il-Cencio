// Simulazione riproducibile dei promemoria giornalieri (nessun test runner nel repo):
//   node backend/lib/dailyReminders.sim.js
// Esce con codice 1 se un controllo fallisce.
import assert from 'node:assert/strict';
import { dailyReminderMessages } from './dailyReminders.js';

const week = {
  start: '2026-11-30', end: '2026-12-04',
  assignments: [
    { userId: 'a', roomName: 'Cucina',    done: false },
    { userId: 'a', roomName: 'Ingresso',  done: true },
    { userId: 'b', roomName: 'Bagno',     done: false },
    { userId: 'c', roomName: 'Soggiorno', done: true },
    { userId: 'd', roomName: 'Balcone',   done: false },
  ],
};
const enabled = new Set(['a', 'b', 'c']); // d non ha attivato i promemoria

const users = (today) => dailyReminderMessages(week, today, enabled).map(m => m.userId).sort();

// Primo e ultimo giorno: niente, ci sono già gli avvisi di inizio e fine turno.
assert.deepEqual(users('2026-11-30'), []);
assert.deepEqual(users('2026-12-04'), []);
// Fuori dal turno: niente.
assert.deepEqual(users('2026-12-05'), []);
// Giorni intermedi: solo chi l'ha attivato e ha stanze non fatte (non c, non d).
assert.deepEqual(users('2026-12-02'), ['a', 'b']);
// Testo: solo le stanze non fatte e i giorni che mancano.
const [msgA] = dailyReminderMessages(week, '2026-12-02', enabled).filter(m => m.userId === 'a');
assert.equal(msgA.payload.body, 'Ti resta da fare Cucina: mancano 2 giorni alla fine del turno.');
const [msgB] = dailyReminderMessages(week, '2026-12-03', enabled).filter(m => m.userId === 'b');
assert.equal(msgB.payload.body, 'Ti resta da fare Bagno: manca 1 giorno alla fine del turno.');
// Nessun turno in corso o nessuno abilitato: niente.
assert.deepEqual(dailyReminderMessages(null, '2026-12-02', enabled), []);
assert.deepEqual(dailyReminderMessages(week, '2026-12-02', new Set()), []);
// Turni di 1 o 2 giorni: nessun giorno intermedio, nessun promemoria.
assert.deepEqual(dailyReminderMessages({ ...week, start: '2026-12-02', end: '2026-12-02' }, '2026-12-02', enabled), []);
assert.deepEqual(dailyReminderMessages({ ...week, start: '2026-12-02', end: '2026-12-03' }, '2026-12-03', enabled), []);

console.log('dailyReminders: tutti i controlli superati');
