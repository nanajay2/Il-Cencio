import { Check, LogIn, Home } from 'lucide-react';

// `houses` arriva da GET /api/houses/mine: e' la lista (server-side, non
// cache locale) delle case a cui l'identita' Supabase autenticata
// appartiene. Passare da una casa all'altra e' solo un cambio di
// puntatore lato client (stessa sessione, nessun re-login) — vedi
// App.jsx:switchAccount.
export function HouseSwitcherModal({ houses, activeHouseId, onSelect, onAddExisting, onAddNew, onClose }) {
  return (
    <div className="fixed inset-0 bg-[rgba(23,36,31,.72)] backdrop-blur-md z-[400] flex items-end justify-center" onClick={onClose}>
      <div
        className="bg-card rounded-t-3xl w-full max-w-[480px] px-6 pt-7 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] shadow-[0_-8px_40px_rgba(0,0,0,.25)] [animation:slideUp_.35s_cubic-bezier(.34,1.56,.64,1)]"
        onClick={e => e.stopPropagation()}
      >
        <div className="w-10 h-1 bg-border rounded-full mx-auto mb-5" />
        <h2 className="font-display font-extrabold text-[1.3rem] text-ink mb-1">Le tue case</h2>
        <p className="text-[.82rem] text-ink-2 mb-5">Passa da una casa all'altra o aggiungine una nuova</p>

        <div className="flex flex-col gap-2 mb-4">
          {houses.map(a => {
            const active = a.houseId === activeHouseId;
            return (
              <button
                key={a.houseId}
                onClick={() => !active && onSelect(a)}
                className={
                  'p-[14px_16px] border-[1.5px] rounded-2xl cursor-pointer font-sans text-left transition-all flex items-center justify-between gap-3 ' +
                  (active ? 'border-primary bg-primary-soft' : 'border-border bg-page hover:border-strong hover:bg-soft')
                }
              >
                <span className="flex flex-col gap-0.5 min-w-0">
                  <span className="text-[.95rem] font-extrabold text-ink truncate">{a.houseName}</span>
                  <span className="text-[.72rem] text-ink-2 truncate">{a.userName}{a.isAdmin ? ' · admin' : ''}</span>
                </span>
                {active && <Check size={18} className="text-ink flex-shrink-0" />}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-2 pt-3 border-t border-border">
          <button
            onClick={onAddExisting}
            className="w-full py-3 rounded-2xl border-[1.5px] border-dashed border-border bg-transparent cursor-pointer text-[.85rem] font-bold text-ink-2 hover:border-primary hover:text-primary-ink transition-colors flex items-center justify-center gap-1.5"
          >
            <LogIn size={16} /> Entra in un'altra casa
          </button>
          <button
            onClick={onAddNew}
            className="w-full py-3 rounded-2xl border-[1.5px] border-dashed border-border bg-transparent cursor-pointer text-[.85rem] font-bold text-ink-2 hover:border-primary hover:text-primary-ink transition-colors flex items-center justify-center gap-1.5"
          >
            <Home size={16} /> Crea una nuova casa
          </button>
        </div>
      </div>
    </div>
  );
}
