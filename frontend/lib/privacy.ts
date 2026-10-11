const METERS_PER_DEGREE_LAT = 111320;

/**
 * Location perturbation: moves a point by a random offset uniformly distributed over the disk of the given radius.
 * @param lat real latitude
 * @param lon real longitude
 * @param radiusMeters maximum displacement in meters; 0 or less returns the point unchanged
 * @returns the perturbed position
 */
export function perturbCoordinate(lat: number, lon: number, radiusMeters: number): { lat: number; lon: number } {
  if (radiusMeters <= 0)
    return { lat, lon };

  const angle = Math.random() * 2 * Math.PI;
  const distance = Math.sqrt(Math.random()) * radiusMeters;

  const dLat = (distance * Math.cos(angle)) / METERS_PER_DEGREE_LAT;
  const metersPerDegreeLon = METERS_PER_DEGREE_LAT * Math.cos((lat * Math.PI) / 180);
  const dLon = (distance * Math.sin(angle)) / metersPerDegreeLon;

  return { lat: lat + dLat, lon: lon + dLon };
}
