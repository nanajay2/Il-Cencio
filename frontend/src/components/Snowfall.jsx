import { useMemo } from 'react';

const FLAKES = 36;

// Neve dietro i contenuti: livello fisso che non intercetta i tocchi.
// Con le animazioni ridotte del sistema la neve non si mostra (vedi index.css).
export function Snowfall() {
  const flakes = useMemo(() => {
    let seed = 7;
    const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    return Array.from({ length: FLAKES }, () => {
      const size = 3 + rnd() * 5;
      return {
        left: `${(rnd() * 100).toFixed(1)}%`,
        width: size,
        height: size,
        opacity: 0.45 + rnd() * 0.5,
        animationDuration: `${(10 + rnd() * 10).toFixed(1)}s`,
        animationDelay: `-${(rnd() * 20).toFixed(1)}s`,
      };
    });
  }, []);

  return (
    <div aria-hidden="true" className="snowfall">
      {flakes.map((style, i) => <span key={i} className="flake" style={style} />)}
    </div>
  );
}
