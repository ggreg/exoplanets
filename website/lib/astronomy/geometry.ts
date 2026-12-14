/**
 * Transit geometry for the illustrative animations (Chapters 1 and 5).
 * Units: stellar radii. These are exact geometric formulas, not fits to data.
 */

/** Area of overlap of two circles (radii r1, r2, centre distance d). */
export function overlapArea(r1: number, r2: number, d: number): number {
  if (d >= r1 + r2) return 0;
  if (d <= Math.abs(r1 - r2)) return Math.PI * Math.min(r1, r2) ** 2;
  const a = r1 * r1 * Math.acos((d * d + r1 * r1 - r2 * r2) / (2 * d * r1));
  const b = r2 * r2 * Math.acos((d * d + r2 * r2 - r1 * r1) / (2 * d * r2));
  const c = 0.5 * Math.sqrt((-d + r1 + r2) * (d + r1 - r2) * (d - r1 + r2) * (d + r1 + r2));
  return a + b - c;
}

/** Relative brightness of a uniform stellar disk (radius 1) with a dark planet of radius k at sky distance d. */
export function uniformFlux(k: number, d: number): number {
  return 1 - overlapArea(1, k, d) / Math.PI;
}

/**
 * Relative brightness with linear limb darkening I(μ) = 1 − u(1 − μ), by numerically
 * integrating the star's surface brightness under the planet's disk.
 */
export function limbDarkenedFlux(k: number, d: number, u = 0.4, n = 24): number {
  if (d >= 1 + k) return 1;
  const total = Math.PI * (1 - u / 3);
  let blocked = 0;
  for (let i = 0; i < n; i++) {
    const r = (k * (i + 0.5)) / n;
    for (let j = 0; j < n; j++) {
      const th = (2 * Math.PI * (j + 0.5)) / n;
      const x = d + r * Math.cos(th);
      const y = r * Math.sin(th);
      const rr = x * x + y * y;
      if (rr >= 1) continue;
      const mu = Math.sqrt(1 - rr);
      blocked += (1 - u * (1 - mu)) * r * (k / n) * ((2 * Math.PI) / n);
    }
  }
  return 1 - blocked / total;
}

export interface OrbitPoint {
  /** position on the sky, stellar radii: x to the right, y up */
  x: number;
  y: number;
  /** towards the observer is positive */
  z: number;
}

/**
 * Circular orbit of radius a (stellar radii) seen at inclination i (90° = edge-on).
 * phase 0 = mid-transit (planet between us and the star).
 */
export function orbitPosition(phase: number, a: number, inclinationDeg: number): OrbitPoint {
  const th = 2 * Math.PI * phase;
  const inc = (inclinationDeg * Math.PI) / 180;
  return { x: a * Math.sin(th), y: -a * Math.cos(th) * Math.cos(inc), z: a * Math.cos(th) * Math.sin(inc) };
}

/** Impact parameter b = a·cos(i): how far from the star's centre the planet crosses. */
export function impactParameter(a: number, inclinationDeg: number): number {
  return a * Math.cos((inclinationDeg * Math.PI) / 180);
}

/** Does the planet's disk touch the star's disk at any point of the orbit? */
export function transits(a: number, inclinationDeg: number, k: number): boolean {
  return impactParameter(a, inclinationDeg) < 1 + k;
}

/** Brightness of the system at a given orbital phase (planet dark, hidden when behind). */
export function systemFlux(phase: number, a: number, inclinationDeg: number, k: number, limbU: number | null = null): number {
  const p = orbitPosition(phase, a, inclinationDeg);
  if (p.z <= 0) return 1;
  const d = Math.hypot(p.x, p.y);
  return limbU === null ? uniformFlux(k, d) : limbDarkenedFlux(k, d, limbU);
}

/** Fraction of randomly oriented circular orbits that transit: (R* + Rp)/a ≈ 1/a for small planets. */
export function transitProbability(a: number, k = 0): number {
  return Math.min(1, (1 + k) / a);
}
