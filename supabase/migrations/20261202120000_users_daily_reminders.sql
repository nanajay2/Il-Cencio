-- Promemoria giornalieri: preferenza per coinquilino (una riga users per casa,
-- quindi vale per la singola casa). Spenta di default: chi non la attiva
-- continua a ricevere solo gli avvisi di inizio e fine turno.
alter table users add column daily_reminders boolean not null default false;
