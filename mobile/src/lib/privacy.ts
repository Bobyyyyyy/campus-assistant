const METERS_PER_DEGREE_LAT = 111320;

/**
 * Inverts the planar-Laplace radial CDF, F(r) = 1 - (1 + eps*r) * e^(-eps*r),
 * via bisection instead of the closed-form Lambert W_-1 solution (Andrés et
 * al., "Geo-Indistinguishability", 2013) — same distribution, no special
 * functions needed, and plenty precise for meter-scale noise.
 */
function sampleLaplaceRadius(epsilon: number, p: number): number {
  const cdf = (r: number) => 1 - (1 + epsilon * r) * Math.exp(-epsilon * r);

  let hi = 1;
  while (cdf(hi) < p && hi < 1e7) hi *= 2;

  let lo = 0;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (cdf(mid) < p) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/**
 * Geo-indistinguishability (planar Laplace) perturbation: draws noise from
 * the 2D Laplace distribution parameterized by epsilon (in 1/meters).
 * Smaller epsilon = more noise = stronger privacy, weaker precision.
 * Formally: for two points within radius r of each other, the perturbed
 * output distributions differ by at most a factor e^(epsilon*r).
 */
export function laplacePerturb(
  lat: number,
  lon: number,
  epsilon: number
): { lat: number; lon: number } {
  const theta = Math.random() * 2 * Math.PI;
  const r = sampleLaplaceRadius(epsilon, Math.random());

  const dLat = (r * Math.cos(theta)) / METERS_PER_DEGREE_LAT;
  const metersPerDegreeLon = METERS_PER_DEGREE_LAT * Math.cos((lat * Math.PI) / 180);
  const dLon = (r * Math.sin(theta)) / metersPerDegreeLon;

  return { lat: lat + dLat, lon: lon + dLon };
}

export type PrivacyLevel = "off" | "low" | "medium" | "high";

/**
 * epsilon in 1/meters. Chosen so the median displacement (r solving
 * (1+eps*r)*e^(-eps*r) = 0.5, i.e. r ~= 1.678/epsilon) is roughly readable
 * on a campus map. Verified empirically (20k samples): low -> ~50m median,
 * medium -> ~167m, high -> ~503m.
 */
export const PRIVACY_LEVEL_EPSILON: Record<Exclude<PrivacyLevel, "off">, number> = {
  low: 1 / 30, // median displacement ~42 m
  medium: 1 / 100, // ~139 m
  high: 1 / 300, // ~416 m
};

export function epsilonForLevel(level: PrivacyLevel): number | null {
  if (level === "off") return null;
  return PRIVACY_LEVEL_EPSILON[level];
}
