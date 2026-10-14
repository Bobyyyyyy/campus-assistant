const METERS_PER_DEGREE_LAT = 111320;

const SENSITIVITY = 1; // maximum change of the output when the input changes by one meter

/**
 * Samples the absolute value of a Laplace variable.
 * @param b scale of the Laplace distribution
 * @returns a non-negative number
 */
function sampleAbsLaplace(b: number): number {
  const u = 1 - Math.random(); 
  return -b * Math.log(u);
}

/**
 * Samples the distance of the planar-Laplace noise from the true position.
 * @param epsilon privacy parameter in 1/meters
 * @returns a distance in meters
 */
function sampleLaplaceRadius(epsilon: number): number {
  const b = SENSITIVITY / epsilon;
  return sampleAbsLaplace(b) + sampleAbsLaplace(b);
}

/**
 * Geo-indistinguishability (planar Laplace) perturbation
 */
export function laplacePerturb(
  lat: number,
  lon: number,
  epsilon: number
): { lat: number; lon: number } {
  const theta = Math.random() * 2 * Math.PI;
  const r = sampleLaplaceRadius(epsilon);

  const dLat = (r * Math.cos(theta)) / METERS_PER_DEGREE_LAT;
  const metersPerDegreeLon = METERS_PER_DEGREE_LAT * Math.cos((lat * Math.PI) / 180);
  const dLon = (r * Math.sin(theta)) / metersPerDegreeLon;

  return { lat: lat + dLat, lon: lon + dLon };
}

export type PrivacyLevel = "off" | "low" | "medium" | "high";

/**
 * epsilon in 1/meters. 
 */
export const PRIVACY_LEVEL_EPSILON: Record<Exclude<PrivacyLevel, "off">, number> = {
  low: 1 / 30, // median displacement ~50 m
  medium: 1 / 100, // ~168 m
  high: 1 / 300, // ~503 m
};

/**
 * Epsilon of a privacy level.
 * @param level the privacy level chosen by the user
 * @returns epsilon in 1/meters, or null when the level is off (no noise)
 */
export function epsilonForLevel(level: PrivacyLevel): number | null {
  if (level === "off") return null;
  return PRIVACY_LEVEL_EPSILON[level];
}
