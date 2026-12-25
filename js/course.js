// The bay city course. Points are [x, height, z]; the race starts towards -z and runs downhill.
// Distances (`s`) are metres along the road, `x` is metres right of its centre.
export const bayCity = {
  halfWidth: 8,
  finish: 2000,
  points: [
    [0, 122, 60], [0, 121, 0], [0, 112, -90], [14, 103, -170], [78, 97, -226], [170, 94, -236], [252, 90, -240],
    [312, 85, -272], [316, 78, -334], [262, 73, -372], [176, 69, -376], [92, 65, -380], [18, 62, -388],
    [-38, 58, -418], [-42, 53, -468], [6, 47, -496], [70, 43, -514], [104, 39, -580], [70, 34, -668],
    [12, 28, -752], [0, 23, -850], [0, 21, -930], [0, 13, -1050], [0, 11, -1140], [0, 10, -1230], [0, 10, -1330], [0, 10, -1400],
  ],
  // What the road stands on. `drop` is how far below it the city lies, `tilt` how much it leans in bends.
  zones: [
    { to: 340, kind: 'street', drop: 1, tilt: 0.15 }, { to: 1330, kind: 'viaduct', drop: 15, tilt: 1 }, { to: 1478, kind: 'street', drop: 1, tilt: 0.15 },
    { to: 1726, kind: 'viaduct', drop: 15, tilt: 1 }, { to: 3000, kind: 'pier', drop: 15, tilt: 1 },
  ],
  // Sections without barrier: a racer can leave the road there. side -1 is left, 1 is right.
  openings: [{ from: 424, to: 466, side: -1 }, { from: 850, to: 901, side: 1 }],
  // Flights that land further down the road, used by daring rivals.
  shortcuts: [{ from: 428, side: -1, to: 800 }, { from: 852, side: 1, to: 1240 }],
  gaps: [{ from: 1540, to: 1620 }],
  ramps: [
    { s: 205, x: 0, width: 7, length: 15, height: 2.6 },
    { s: 1525, x: 0, width: 16, length: 15, height: 3.4 },
  ],
  pads: [
    { s: 118, x: -4 }, { s: 118, x: 4 }, { s: 330, x: 4 }, { s: 640, x: 3 }, { s: 735, x: -4 }, { s: 1000, x: 4 },
    { s: 1110, x: -3 }, { s: 1346, x: 0 }, { s: 1460, x: -4 }, { s: 1460, x: 4 }, { s: 1736, x: 3 }, { s: 1846, x: -4 },
  ],
  coinLines: [
    { from: 60, to: 90, x: 0 }, { from: 222, to: 250, x: 0, lift: 3 }, { from: 290, to: 322, x: 4 }, { from: 660, to: 700, x: -3 },
    { from: 760, to: 790, x: 5 }, { from: 1034, to: 1074, x: -4 }, { from: 1135, to: 1165, x: 5 }, { from: 1380, to: 1430, x: 2 },
    { from: 1546, to: 1616, x: 0, lift: 6 }, { from: 1676, to: 1716, x: -4 }, { from: 1776, to: 1826, x: 4 },
  ],
  obstacles: [
    { s: 160, x: -2, kind: 'cone' }, { s: 160, x: 0, kind: 'cone' }, { s: 160, x: 2, kind: 'cone' }, { s: 278, x: -3, kind: 'hay' }, { s: 281, x: 0.5, kind: 'hay' },
    { s: 400, x: 2, kind: 'tyres' }, { s: 466, x: 3, kind: 'hay' }, { s: 585, x: 1, kind: 'cone' }, { s: 588, x: 3, kind: 'cone' }, { s: 591, x: 5, kind: 'cone' },
    { s: 700, x: 4, kind: 'hay' }, { s: 703, x: 0.8, kind: 'hay' }, { s: 812, x: -3, kind: 'tyres' }, { s: 905, x: -2, kind: 'hay' }, { s: 962, x: -4, kind: 'cone' },
    { s: 962, x: -2, kind: 'cone' }, { s: 1050, x: 2, kind: 'tyres' }, { s: 1096, x: 2, kind: 'hay' }, { s: 1200, x: -4, kind: 'hay' }, { s: 1203, x: 3, kind: 'hay' },
    { s: 1290, x: -2, kind: 'cone' }, { s: 1290, x: 2, kind: 'cone' }, { s: 1372, x: 5, kind: 'tyres' }, { s: 1412, x: -3, kind: 'hay' }, { s: 1691, x: 2, kind: 'hay' },
    { s: 1761, x: -2, kind: 'tyres' }, { s: 1804, x: 0, kind: 'hay' }, { s: 1878, x: 0, kind: 'cone' }, { s: 1878, x: 2, kind: 'cone' }, { s: 1878, x: 4, kind: 'cone' },
    { s: 1914, x: 3, kind: 'tyres' }, { s: 1954, x: -3, kind: 'hay' },
  ],
};
