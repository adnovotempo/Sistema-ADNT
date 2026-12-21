const TICKS = Array.from({ length: 60 }, (_, index) => index);

/** Mostrador de relógio: o "tempo" de Novo Tempo. Usado na capa do site e nas telas de acesso. */
export function ClockDial() {
  return (
    <svg viewBox="0 0 400 400" className="h-full w-full" fill="none" aria-hidden="true">
      <circle cx="200" cy="200" r="197" stroke="white" strokeOpacity="0.07" />
      <circle cx="200" cy="200" r="148" stroke="white" strokeOpacity="0.05" />
      {TICKS.map((tick) => {
        const major = tick % 5 === 0;
        return (
          <line
            key={tick}
            x1="200" x2="200" y1={major ? 14 : 18} y2="28"
            stroke={tick === 0 ? '#ec5727' : 'white'}
            strokeOpacity={tick === 0 ? 1 : major ? 0.4 : 0.16}
            strokeWidth={tick === 0 ? 2.5 : 1.25}
            strokeLinecap="round"
            transform={`rotate(${tick * 6} 200 200)`}
          />
        );
      })}
    </svg>
  );
}
