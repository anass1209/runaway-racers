// Turns the control points of a course into a road sampled every metre. No graphics here.
const MAX_BANK = 0.26;
const FLIGHT_ROOM = 48;

const catmull = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

export function buildTrack(course) {
  const zoneAt = (s) => course.zones.find((zone) => s < zone.to);
  const samples = shape(resample(course.points), (s) => zoneAt(s).tilt);
  const city = samples.map(({ x, y, z }, s) => ({ x, z, y: y - zoneAt(s).drop })).filter((_, s) => s % 24 === 0);
  const within = (zone, s) => s >= zone.from && s <= zone.to;

  const at = (s) => {
    const position = clamp(s, 0, samples.length - 1.001);
    const index = Math.floor(position);
    return blend(samples[index], samples[index + 1], position - index);
  };
  const rampLift = (s, x) => {
    const ramp = course.ramps.find((r) => s >= r.s && s < r.s + r.length && Math.abs(x - r.x) < r.width / 2);
    return ramp ? ramp.height * ((s - ramp.s) / ramp.length) ** 1.5 : 0;
  };

  return {
    course,
    samples,
    length: samples.length - 1,
    at,
    zoneAt,
    hasRoad: (s) => !course.gaps.some((gap) => within(gap, s)),
    isOpen: (s, side) => course.openings.some((opening) => opening.side === side && within(opening, s)),
    height: (s, x) => at(s).y - x * at(s).bank + rampLift(s, x),
    place: (s, x, lift = 0) => {
      const p = at(s);
      return { x: p.x + p.rightX * x, y: p.y - x * p.bank + rampLift(s, x) + lift, z: p.z + p.rightZ * x };
    },
    nearest: (x, z) => nearest(samples, x, z),
    ground: (x, z) => groundHeight(city, x, z),
    isUnderFlight: (x, z, room = FLIGHT_ROOM) => course.shortcuts.some(({ from, to }) => distanceToLine(at(from), at(to), { x, z }) < room),
  };
}

function resample(points) {
  const dense = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [points[Math.max(i - 1, 0)], points[i], points[i + 1], points[Math.min(i + 2, points.length - 1)]];
    for (let step = 0; step < 200; step++) dense.push([0, 1, 2].map((axis) => catmull(a[axis], b[axis], c[axis], d[axis], step / 200)));
  }
  const road = [{ x: dense[0][0], y: dense[0][1], z: dense[0][2] }];
  let travelled = 0;
  for (let i = 1; i < dense.length; i++) {
    const [from, to] = [dense[i - 1], dense[i]];
    const stretch = Math.hypot(to[0] - from[0], to[2] - from[2]);
    while (travelled + stretch >= road.length) {
      const t = (road.length - travelled) / stretch;
      road.push({ x: from[0] + (to[0] - from[0]) * t, y: from[1] + (to[1] - from[1]) * t, z: from[2] + (to[2] - from[2]) * t });
    }
    travelled += stretch;
  }
  return road;
}

function shape(road, tiltAt) {
  const last = road.length - 1;
  const headings = road.map((_, i) => {
    const [a, b] = [road[Math.max(i - 1, 0)], road[Math.min(i + 1, last)]];
    return Math.atan2(b.x - a.x, a.z - b.z);
  });
  const bend = (i, reach) => angleBetween(headings[Math.max(i - reach, 0)], headings[Math.min(i + reach, last)]) / (2 * reach);
  const tilt = (i) => (tiltAt(Math.max(i - 24, 0)) + tiltAt(i) + tiltAt(i + 24)) / 3;
  return road.map((point, i) => ({
    ...point,
    heading: headings[i],
    forwardX: Math.sin(headings[i]), forwardZ: -Math.cos(headings[i]),
    rightX: Math.cos(headings[i]), rightZ: Math.sin(headings[i]),
    slope: (road[Math.min(i + 4, last)].y - road[Math.max(i - 4, 0)].y) / 8,
    curve: bend(i, 6),
    bank: clamp(bend(i, 22) * 13, -MAX_BANK, MAX_BANK) * tilt(i),
  }));
}

export function angleBetween(from, to) {
  const turn = (to - from) % (2 * Math.PI);
  if (turn > Math.PI) return turn - 2 * Math.PI;
  return turn < -Math.PI ? turn + 2 * Math.PI : turn;
}

function blend(a, b, t) {
  const mixed = {};
  for (const key in a) mixed[key] = a[key] + (b[key] - a[key]) * t;
  return mixed;
}

function distanceToLine(a, b, { x, z }) {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1);
  return Math.hypot(a.x + dx * t - x, a.z + dz * t - z);
}

function nearest(samples, x, z) {
  let best = 0;
  let bestDistance = Infinity;
  for (let i = 0; i < samples.length; i++) {
    const distance = (samples[i].x - x) ** 2 + (samples[i].z - z) ** 2;
    if (distance < bestDistance) [best, bestDistance] = [i, distance];
  }
  const p = samples[best];
  return { s: best, x: (x - p.x) * p.rightX + (z - p.z) * p.rightZ, distance: Math.sqrt(bestDistance) };
}

function groundHeight(city, x, z) {
  let total = 0;
  let weights = 0;
  for (const p of city) {
    const weight = 1 / ((p.x - x) ** 2 + (p.z - z) ** 2 + 300) ** 2;
    total += p.y * weight;
    weights += weight;
  }
  return total / weights;
}
