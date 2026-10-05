// Monte Carlo evaluation of the planar-Laplace location perturbation (paper, Sec. VII).
// It runs the *app's own code* (mobile/src/lib) on the PoIs served by the back-end.
//
// Usage (back-end running on localhost:8000):  node docs/privacy_eval.mjs
import { laplacePerturb, PRIVACY_LEVEL_EPSILON } from "../mobile/src/lib/privacy.ts";
import { haversineMeters } from "../mobile/src/lib/geo.ts";
import { isOpenNow } from "../mobile/src/lib/openNow.ts";

const API = process.env.API_BASE ?? "http://localhost:8000";
const N_REFERENCE_POINTS = 50; // users are assumed to be near university PoIs
const TRIALS_PER_POINT = 300;
// Fixed instant so the "open now" results do not depend on when the script runs:
// Monday 12:30 (lunch break), local time.
const NOW = new Date(2026, 9, 5, 12, 30);
const LEVELS = ["off", "low", "medium", "high"];

// Small seeded PRNG (mulberry32) so that the experiment is reproducible.
function mulberry32(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
Math.random = mulberry32(42);

const pois = (await (await fetch(`${API}/poi/getall`)).json()).filter((p) => !p.hidden);
const openPois = pois.filter((p) => isOpenNow(p.hours, NOW));

function nearestOpen(lat, lon) {
  let best = null;
  for (const p of openPois) {
    const d = haversineMeters(lat, lon, p.lat, p.lon);
    if (!best || d < best.d) best = { p, d };
  }
  return best;
}

// Reference user positions: a random point within USER_SPREAD_M of a random
// university PoI (a student walking around campus, not standing exactly on a PoI,
// otherwise the true nearest PoI would always be at distance 0).
const USER_SPREAD_M = 200;
const unibo = pois.filter((p) => p.category === "unibo");
const refs = [];
for (let i = 0; i < N_REFERENCE_POINTS; i++) {
  const base = unibo[Math.floor(Math.random() * unibo.length)];
  const angle = Math.random() * 2 * Math.PI;
  const r = USER_SPREAD_M * Math.sqrt(Math.random());
  refs.push({
    lat: base.lat + (r * Math.cos(angle)) / 111320,
    lon: base.lon + (r * Math.sin(angle)) / (111320 * Math.cos((base.lat * Math.PI) / 180)),
  });
}

const acc = Object.fromEntries(LEVELS.map((l) => [l, { disp: 0, mismatch: 0, derr: 0, n: 0 }]));
for (const ref of refs) {
  const truth = nearestOpen(ref.lat, ref.lon);
  for (const level of LEVELS) {
    for (let i = 0; i < TRIALS_PER_POINT; i++) {
      const pt = level === "off"
        ? { lat: ref.lat, lon: ref.lon }
        : laplacePerturb(ref.lat, ref.lon, PRIVACY_LEVEL_EPSILON[level]);
      const seen = nearestOpen(pt.lat, pt.lon);
      const a = acc[level];
      a.disp += haversineMeters(ref.lat, ref.lon, pt.lat, pt.lon);
      if (seen.p.id !== truth.p.id) a.mismatch++;
      a.derr += Math.abs(haversineMeters(pt.lat, pt.lon, truth.p.lat, truth.p.lon) - truth.d);
      a.n++;
    }
  }
}

const out = {
  setup: {
    pois: pois.length, openAtEvaluationTime: openPois.length,
    referencePoints: N_REFERENCE_POINTS, trialsPerPoint: TRIALS_PER_POINT,
    samplesPerLevel: N_REFERENCE_POINTS * TRIALS_PER_POINT, evaluatedAt: NOW.toString(),
    epsilonPerMeter: PRIVACY_LEVEL_EPSILON,
  },
  results: Object.fromEntries(LEVELS.map((l) => {
    const a = acc[l];
    return [l, {
      meanDisplacementM: +(a.disp / a.n).toFixed(1),
      nearestPoiChangedPct: +((100 * a.mismatch) / a.n).toFixed(1),
      meanDistanceErrorM: +(a.derr / a.n).toFixed(1),
    }];
  })),
};
console.log(JSON.stringify(out, null, 2));
