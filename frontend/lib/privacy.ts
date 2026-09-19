const METERS_PER_DEGREE_LAT = 111320;

/**
 * Location perturbation: displaces a point by a random offset, uniformly
 * distributed over the disk of the given radius (not just its edge), which
 * is the standard way to add spatial noise for location privacy.
 * radius <= 0 returns the point unchanged (no privacy protection).
 */
export function perturbCoordinate(
  lat: number,
  lon: number,
  radiusMeters: number
): { lat: number; lon: number } {
  if (radiusMeters <= 0) return { lat, lon };

  const angle = Math.random() * 2 * Math.PI;
  const distance = Math.sqrt(Math.random()) * radiusMeters;

  const dLat = (distance * Math.cos(angle)) / METERS_PER_DEGREE_LAT;
  const metersPerDegreeLon = METERS_PER_DEGREE_LAT * Math.cos((lat * Math.PI) / 180);
  const dLon = (distance * Math.sin(angle)) / metersPerDegreeLon;

  return { lat: lat + dLat, lon: lon + dLon };
}
