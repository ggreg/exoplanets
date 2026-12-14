/** Chapter 2 — schematic of one TESS observing sector: four cameras, 24° × 96°. ILLUSTRATION. */
export default function TessDiagram() {
  const cams = [0, 1, 2, 3];
  return (
    <svg viewBox="0 0 640 300" className="w-full" role="img" aria-label="Schematic of one TESS sector: four square camera fields, each 24 by 24 degrees, stacked into a strip 24 by 96 degrees that reaches from near the ecliptic to the ecliptic pole. Each camera has four CCD detectors.">
      <rect width="640" height="300" rx="10" fill="#0b1022" />
      {/* sky hemisphere sketch */}
      <g transform="translate(150 262)">
        <path d="M -120 0 A 120 120 0 0 1 120 0" fill="none" stroke="rgba(160,168,200,0.45)" />
        <line x1="-132" x2="132" y1="0" y2="0" stroke="rgba(160,168,200,0.45)" />
        {[30, 60].map((lat) => (
          <path key={lat} d={`M ${-120 * Math.cos((lat * Math.PI) / 180)} ${-120 * Math.sin((lat * Math.PI) / 180)} L ${120 * Math.cos((lat * Math.PI) / 180)} ${-120 * Math.sin((lat * Math.PI) / 180)}`} stroke="rgba(140,150,190,0.13)" />
        ))}
        {cams.map((c) => {
          const a0 = ((6 + c * 24) * Math.PI) / 180;
          const a1 = ((6 + (c + 1) * 24) * Math.PI) / 180;
          const r0 = 120;
          const wdt = 0.2;
          const p = (ang: number, off: number) => `${r0 * Math.cos(ang) * off} ${-r0 * Math.sin(ang)}`;
          return <path key={c} d={`M ${p(a0, wdt)} L ${p(a1, wdt)} L ${p(a1, -wdt)} L ${p(a0, -wdt)} Z`} fill={`rgba(99,210,232,${0.14 + c * 0.05})`} stroke="#63d2e8" strokeWidth="1" />;
        })}
        <text x="0" y="-128" textAnchor="middle" fontSize="10" fill="#9ba0b6" fontFamily="var(--font-mono)">
          ecliptic pole
        </text>
        <text x="136" y="4" fontSize="10" fill="#9ba0b6" fontFamily="var(--font-mono)">
          ecliptic
        </text>
        <text x="0" y="22" textAnchor="middle" fontSize="10" fill="#9ba0b6" fontFamily="var(--font-mono)">
          one hemisphere of sky · one sector shaded
        </text>
      </g>
      {/* the strip, flattened */}
      <g transform="translate(340 40)">
        {cams.map((c) => (
          <g key={c} transform={`translate(${c * 62} 0)`}>
            <rect width="58" height="58" fill={`rgba(99,210,232,${0.1 + c * 0.04})`} stroke="#63d2e8" />
            <line x1="29" x2="29" y1="0" y2="58" stroke="rgba(99,210,232,0.45)" strokeDasharray="2 3" />
            <line x1="0" x2="58" y1="29" y2="29" stroke="rgba(99,210,232,0.45)" strokeDasharray="2 3" />
            <text x="29" y="76" textAnchor="middle" fontSize="10" fill="#9ba0b6" fontFamily="var(--font-mono)">
              camera {c + 1}
            </text>
          </g>
        ))}
        <g stroke="#f3b54a" fill="#f3b54a" fontFamily="var(--font-mono)" fontSize="10.5">
          <line x1="0" x2="244" y1="-12" y2="-12" />
          <line x1="0" x2="0" y1="-17" y2="-7" />
          <line x1="244" x2="244" y1="-17" y2="-7" />
          <text x="122" y="-19" textAnchor="middle" stroke="none">
            96° — four cameras side by side
          </text>
          <line x1="-12" x2="-12" y1="0" y2="58" />
          <line x1="-17" x2="-7" y1="0" y2="0" />
          <line x1="-17" x2="-7" y1="58" y2="58" />
          <text x="-20" y="33" textAnchor="end" stroke="none">
            24°
          </text>
        </g>
        <text x="0" y="112" fontSize="11" fill="#c9c5ba">
          <tspan x="0">Each camera: 24° × 24° on four CCD detectors.</tspan>
          <tspan x="0" dy="17">One pixel spans 21 arcseconds of sky.</tspan>
          <tspan x="0" dy="17">TESS stares at one strip (a “sector”) for</tspan>
          <tspan x="0" dy="17">about 27 days, then moves to the next.</tspan>
        </text>
        <g transform="translate(0 196)">
          <circle cx="7" cy="7" r="7" fill="#f6c453" />
          <text x="22" y="11" fontSize="10" fill="#9ba0b6" fontFamily="var(--font-mono)">
            full Moon ≈ 0.5° wide: a 24° field is ~48 Moons across
          </text>
        </g>
      </g>
    </svg>
  );
}
