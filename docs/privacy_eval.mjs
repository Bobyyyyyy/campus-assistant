// Monte Carlo evaluation of the location perturbation: how much it protects the position (privacy) and how
// much it worsens the suggestions of the server (quality of service). Results of the paper, Section Results.
//
// It runs the code of the app (mobile/src/lib) on the PoIs served by the back-end. For each privacy level:
//   1. a user position is perturbed many times;
//   2. the nearest open PoI is looked for from the perturbed position, as the server would do;
//   3. it is compared with the nearest open PoI from the true position.
//
// Usage (back-end running on localhost:8000):  NODE_NO_WARNINGS=1 node docs/privacy_eval.mjs
import { laplacePerturb, PRIVACY_LEVEL_EPSILON } from "../mobile/src/lib/privacy.ts";
import { haversineMeters } from "../mobile/src/lib/geo.ts";
import { isOpenNow } from "../mobile/src/lib/openNow.ts";

// ---- Parameters ----
const API = process.env.API_BASE ?? "http://localhost:8000";
const NUMBER_OF_USERS = 50; // simulated user positions
const TRIALS_PER_USER = 300; // perturbations of each position, for each privacy level
const USER_SPREAD_M = 200; // a user is within this distance from a university PoI
const EVALUATION_TIME = new Date(2026, 9, 5, 12, 30); // Monday 12:30, when most PoIs are open
const LEVELS = ["off", "low", "medium", "high"];
const METERS_PER_DEGREE_LAT = 111320;

// ---- Fixed seed: the results are the same at every run ----
// https://github.com/cprosche/mulberry32
function mulberry32(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
Math.random = mulberry32(42);

// ---- Data ----
const pois = (await (await fetch(`${API}/poi/getall`)).json()).filter((p) => !p.hidden);
const openPois = pois.filter((p) => isOpenNow(p.hours, EVALUATION_TIME));
const universityPois = pois.filter((p) => p.category === "unibo");

/** The nearest open PoI to a position, with its distance in meters. */
function nearestOpenPoi({ lat, lon }) {
  let best = null;
  for (const poi of openPois) {
    const distance = haversineMeters(lat, lon, poi.lat, poi.lon);
    if (!best || distance < best.distance) best = { poi, distance };
  }
  return best;
}

/**
 * A user position: a random point within USER_SPREAD_M of a random university PoI. A student walks around the
 * campus, and is not exactly on a PoI (otherwise the nearest PoI would always be at distance 0).
 */
function randomUserPosition() {
  const base = universityPois[Math.floor(Math.random() * universityPois.length)];
  const angle = Math.random() * 2 * Math.PI;
  const distance = USER_SPREAD_M * Math.sqrt(Math.random()); // sqrt: uniform over the disk, not on the radius
  return {
    lat: base.lat + (distance * Math.cos(angle)) / METERS_PER_DEGREE_LAT,
    lon: base.lon + (distance * Math.sin(angle)) / (METERS_PER_DEGREE_LAT * Math.cos((base.lat * Math.PI) / 180)),
  };
}

/** The position that the server sees: the true one with the privacy off, a perturbed one otherwise. */
function protectedPosition(position, level) {
  if (level === "off") return position;
  return laplacePerturb(position.lat, position.lon, PRIVACY_LEVEL_EPSILON[level]);
}

// ---- Evaluation ----
const totals = Object.fromEntries(
  LEVELS.map((level) => [level, { displacement: 0, nearestChanged: 0, distanceError: 0, samples: 0 }])
);

const users = Array.from({ length: NUMBER_OF_USERS }, randomUserPosition);

for (const user of users) {
  const truth = nearestOpenPoi(user);

  for (const level of LEVELS) {
    const total = totals[level];

    for (let trial = 0; trial < TRIALS_PER_USER; trial++) {
      const seen = protectedPosition(user, level);
      const found = nearestOpenPoi(seen);

      // Privacy: how far the server believes the user is
      total.displacement += haversineMeters(user.lat, user.lon, seen.lat, seen.lon);
      // Quality of service: the server suggests another PoI, and the distance to the true one is wrong
      if (found.poi.id !== truth.poi.id) total.nearestChanged++;
      total.distanceError += Math.abs(
        haversineMeters(seen.lat, seen.lon, truth.poi.lat, truth.poi.lon) - truth.distance
      );
      total.samples++;
    }
  }
}

// ---- Output ----
const round = (value) => +value.toFixed(1);

console.log(JSON.stringify({
  setup: {
    pois: pois.length,
    openAtEvaluationTime: openPois.length,
    referencePoints: NUMBER_OF_USERS,
    trialsPerPoint: TRIALS_PER_USER,
    samplesPerLevel: NUMBER_OF_USERS * TRIALS_PER_USER,
    evaluatedAt: EVALUATION_TIME.toString(),
    epsilonPerMeter: PRIVACY_LEVEL_EPSILON,
  },
  results: Object.fromEntries(LEVELS.map((level) => {
    const total = totals[level];
    return [level, {
      meanDisplacementM: round(total.displacement / total.samples),
      nearestPoiChangedPct: round((100 * total.nearestChanged) / total.samples),
      meanDistanceErrorM: round(total.distanceError / total.samples),
    }];
  })),
}, null, 2));
