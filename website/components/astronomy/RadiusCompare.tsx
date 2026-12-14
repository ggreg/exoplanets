/** To-scale circles: the star, the student's planet, Jupiter and Earth. Pure SVG, drawn from real radii. */
import { R_EARTH_KM, R_JUP_KM, R_SUN_KM } from "@/lib/astronomy/measurement";

export default function RadiusCompare({ stellarRadiusSolar, radiusRatio }: { stellarRadiusSolar: number; radiusRatio: number }) {
  const R = 150; // star radius in SVG units
  const rp = R * radiusRatio;
  const rj = (R * R_JUP_KM) / (stellarRadiusSolar * R_SUN_KM);
  const re = (R * R_EARTH_KM) / (stellarRadiusSolar * R_SUN_KM);
  const rs = R / stellarRadiusSolar; // the Sun
  const cy = 170;
  const x0 = 250;
  const xP = x0 + 55;
  const xJ = xP + rp + rj + 46;
  const xE = xJ + rj + re + 46;
  const label = (x: number, r: number, text: string, sub: string) => (
    <g>
      <line x1={x} y1={cy + r + 6} x2={x} y2={cy + 70} stroke="#38426e" strokeWidth="1" />
      <text x={x} y={cy + 86} textAnchor="middle" fill="#f4efe4" fontSize="13" fontFamily="var(--font-display)">
        {text}
      </text>
      <text x={x} y={cy + 102} textAnchor="middle" fill="#8f93a6" fontSize="10.5" fontFamily="var(--font-mono)">
        {sub}
      </text>
    </g>
  );
  return (
    <svg
      viewBox="0 0 520 290"
      className="h-auto w-full"
      role="img"
      aria-label={`To-scale comparison. The star WASP-18 has ${stellarRadiusSolar.toFixed(2)} times the Sun's radius. Your planet is ${(radiusRatio * 100).toFixed(1)} percent of the star's width, which is ${(rp / rj).toFixed(2)} times Jupiter and ${(rp / re).toFixed(1)} times Earth.`}
    >
      <defs>
        <radialGradient id="rc-star" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#fff1c9" />
          <stop offset="0.6" stopColor="#f6c768" />
          <stop offset="1" stopColor="#c9801f" />
        </radialGradient>
        <clipPath id="rc-clip">
          <rect x="0" y="0" width="520" height="290" />
        </clipPath>
      </defs>
      <g clipPath="url(#rc-clip)">
        <circle cx={x0 - R} cy={cy} r={R} fill="url(#rc-star)" />
        <circle cx={x0 - R} cy={cy} r={rs} fill="none" stroke="#080c1c" strokeOpacity="0.55" strokeDasharray="4 4" />
        <text x={x0 - R} y={cy - rs + 16} textAnchor="middle" fill="#3b2a08" fontSize="10.5" fontFamily="var(--font-mono)">
          size of the Sun
        </text>
        <text x={x0 - R} y={cy + 6} textAnchor="middle" fill="#3b2a08" fontSize="15" fontFamily="var(--font-display)">
          WASP-18
        </text>
        <text x={x0 - R} y={cy + 24} textAnchor="middle" fill="#3b2a08" fontSize="10.5" fontFamily="var(--font-mono)">
          {stellarRadiusSolar.toFixed(3)} R☉
        </text>
      </g>
      <circle cx={xP} cy={cy} r={rp} fill="#1a2140" stroke="#a895ff" strokeWidth="1.5" />
      <circle cx={xJ} cy={cy} r={rj} fill="#c98b5a" />
      <circle cx={xE} cy={cy} r={Math.max(re, 0.8)} fill="#63a8e8" />
      {label(xP, rp, "Your planet", `${(rp / rj).toFixed(2)} R_Jup`)}
      {label(xJ, rj, "Jupiter", "1 R_Jup")}
      {label(xE, re, "Earth", `${(R_EARTH_KM / R_JUP_KM).toFixed(3)} R_Jup`)}
    </svg>
  );
}
