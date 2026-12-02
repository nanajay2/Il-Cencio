const BULB_COLORS = ['#E0413A', '#F2C14E', '#3FA06A', '#4C8DD6'];

// Filo di lucine per l'intestazione di Oggi nel tema natalizio chiaro.
export function XmasLights() {
  return (
    <svg aria-hidden="true" width="390" height="34" viewBox="0 0 390 34" className="absolute left-1/2 -translate-x-1/2 pointer-events-none" style={{ top: 'env(safe-area-inset-top)' }}>
      <path d="M0 8 Q 23 22 46 10 T 93 10 T 140 10 T 187 10 T 234 10 T 281 10 T 328 10 T 390 10" fill="none" stroke="#2B3A33" strokeWidth="1.5" />
      {Array.from({ length: 13 }, (_, i) => {
        const x = 8 + i * 31;
        const y = 10 + (i % 2 ? 8 : 0);
        return (
          <g key={i} className="xmas-bulb" style={{ animationDelay: `${(i * 0.27).toFixed(2)}s` }}>
            <rect x={x - 1.5} y={y - 3} width="3" height="4" fill="#3B3B3B" />
            <ellipse cx={x} cy={y + 5} rx="4" ry="6" fill={BULB_COLORS[i % 4]} />
          </g>
        );
      })}
    </svg>
  );
}

// Luna per l'intestazione di Oggi nel tema natalizio scuro.
export function XmasMoon() {
  return (
    <svg aria-hidden="true" width="52" height="52" viewBox="0 0 56 56" className="absolute right-0 top-0 pointer-events-none">
      <circle cx="28" cy="28" r="18" fill="#F4E7B8" />
      <circle cx="36" cy="22" r="16" fill="var(--color-page)" />
    </svg>
  );
}

// Rametto di agrifoglio sulla card del turno (tema chiaro).
export function Holly() {
  return (
    <svg aria-hidden="true" width="86" height="64" viewBox="0 0 86 64" className="absolute right-2.5 top-11 opacity-90 pointer-events-none">
      <path d="M40 30c-8-14-26-14-32-4 10-2 14 4 14 10 8-8 14-6 18-6Z" fill="#2E7A55" />
      <path d="M46 30c8-14 26-14 32-4-10-2-14 4-14 10-8-8-14-6-18-6Z" fill="#256548" />
      <circle cx="38" cy="34" r="6" fill="#E0413A" />
      <circle cx="48" cy="36" r="6" fill="#C9303F" />
      <circle cx="43" cy="27" r="5.5" fill="#EF5B4E" />
    </svg>
  );
}

// Fiocco di neve grande e trasparente sulla card del turno (tema scuro).
export function BigSnowflake() {
  return (
    <svg aria-hidden="true" width="140" height="140" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,.09)" strokeWidth="1.1" strokeLinecap="round" className="absolute -right-[30px] -top-[30px] pointer-events-none">
      <path d="M12 2v20M4.9 7l14.2 10M4.9 17 19.1 7M9 4l3 2 3-2M9 20l3-2 3 2" />
    </svg>
  );
}
