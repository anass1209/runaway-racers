// Every course. Points are [x, height, z]; the races start towards -z and run downhill.
// Distances (`s`) are metres along the road, `x` is metres right of its centre.
export const bayCity = {
  id: 'bay',
  name: 'Bay City',
  world: 'bay',
  mood: 'day',
  flip: 1,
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
  bunting: [150, 262, 610, 760, 1040, 1400, 1740, 1896],
  crowds: [[20, 110], [225, 270], [1340, 1470], [1915, 2050]],
};

// Down a snowy valley: village lanes, timber bridges along the mountain, then a frozen lake.
const snowpeak = {
  id: 'snow',
  name: 'Snowpeak Village',
  world: 'alps',
  mood: 'snow',
  flip: 1,
  halfWidth: 8,
  finish: 1990,
  points: [
    [0, 150, 60], [0, 149, 0], [0, 141, -90], [-30, 132, -170], [-110, 125, -215], [-200, 119, -215], [-285, 112, -235], [-325, 104, -305],
    [-285, 97, -365], [-200, 92, -375], [-110, 86, -365], [-30, 81, -385], [20, 75, -440], [10, 67, -510], [-50, 57, -560], [-130, 49, -580],
    [-190, 43, -640], [-170, 37, -720], [-100, 32, -770], [-20, 27, -800], [30, 23, -850], [38, 17, -935], [34, 11, -1030], [-16, 10, -1110],
    [-20, 10, -1200], [15, 10, -1280], [15, 10, -1360], [10, 10, -1430],
  ],
  zones: [
    { to: 230, kind: 'lane', drop: 1, tilt: 0.15 }, { to: 966, kind: 'trestle', drop: 15, tilt: 1 }, { to: 1090, kind: 'lane', drop: 1, tilt: 0.15 },
    { to: 1740, kind: 'trestle', drop: 15, tilt: 1 }, { to: 1866, kind: 'lane', drop: 1, tilt: 0.15 },
    { to: 3000, kind: 'ice', drop: 2.5, tilt: 0.3 },
  ],
  openings: [{ from: 420, to: 470, side: 1 }, { from: 850, to: 900, side: -1 }],
  shortcuts: [{ from: 430, side: 1, to: 800 }, { from: 856, side: -1, to: 1210 }],
  gaps: [{ from: 1700, to: 1785 }],
  ramps: [
    { s: 190, x: 0, width: 7, length: 15, height: 2.6 },
    { s: 1685, x: 0, width: 16, length: 15, height: 3.4 },
  ],
  pads: [
    { s: 110, x: 4 }, { s: 150, x: -4 }, { s: 330, x: -4 }, { s: 560, x: 4 }, { s: 690, x: -4 }, { s: 806, x: 4 }, { s: 1016, x: 3 },
    { s: 1180, x: -4 }, { s: 1290, x: 4 }, { s: 1470, x: -3 }, { s: 1590, x: -4 }, { s: 1590, x: 4 }, { s: 1826, x: -3 }, { s: 1900, x: 4 },
  ],
  coinLines: [
    { from: 64, to: 94, x: 0 }, { from: 207, to: 234, x: 0, lift: 3 }, { from: 280, to: 316, x: 4 }, { from: 500, to: 540, x: -4 },
    { from: 610, to: 646, x: 5 }, { from: 740, to: 776, x: -4 }, { from: 960, to: 1000, x: -3 }, { from: 1070, to: 1104, x: 4 },
    { from: 1220, to: 1260, x: -4 }, { from: 1360, to: 1400, x: 5 }, { from: 1520, to: 1560, x: 0 }, { from: 1706, to: 1780, x: 0, lift: 6 },
    { from: 1850, to: 1886, x: -4 },
  ],
  obstacles: [
    { s: 130, x: -2, kind: 'snowman' }, { s: 170, x: 3, kind: 'cone' }, { s: 170, x: 5, kind: 'cone' }, { s: 262, x: -3, kind: 'logs' }, { s: 298, x: 0, kind: 'snowman' },
    { s: 372, x: 3, kind: 'logs' }, { s: 400, x: -1, kind: 'snowman' }, { s: 480, x: 1, kind: 'cone' }, { s: 483, x: 3, kind: 'cone' }, { s: 486, x: 5, kind: 'cone' },
    { s: 584, x: -2, kind: 'logs' }, { s: 662, x: 2, kind: 'snowman' }, { s: 720, x: 3, kind: 'logs' }, { s: 790, x: -3, kind: 'snowman' }, { s: 836, x: 1, kind: 'logs' },
    { s: 925, x: 3, kind: 'snowman' }, { s: 928, x: -2, kind: 'snowman' }, { s: 1040, x: -3, kind: 'logs' }, { s: 1086, x: -1, kind: 'cone' }, { s: 1086, x: 1, kind: 'cone' },
    { s: 1142, x: 3, kind: 'logs' }, { s: 1205, x: 3, kind: 'snowman' }, { s: 1320, x: -1, kind: 'logs' }, { s: 1345, x: 3, kind: 'snowman' }, { s: 1430, x: -4, kind: 'snowman' },
    { s: 1433, x: 1, kind: 'snowman' }, { s: 1500, x: 4, kind: 'logs' }, { s: 1545, x: -4, kind: 'cone' }, { s: 1545, x: -2, kind: 'cone' }, { s: 1624, x: 1, kind: 'logs' },
    { s: 1806, x: 3, kind: 'snowman' }, { s: 1842, x: 2, kind: 'snowman' }, { s: 1874, x: 0, kind: 'cone' }, { s: 1874, x: 2, kind: 'cone' }, { s: 1922, x: -2, kind: 'logs' }, { s: 1950, x: 3, kind: 'snowman' },
  ],
  bunting: [136, 236, 700, 960, 1100, 1500, 1810, 1890],
  crowds: [[20, 110], [205, 250], [972, 1084], [1905, 2040]],
};

// The bay city again, seen in a mirror, at night, with its own traps.
const midnightHarbor = {
  ...mirrored(bayCity),
  id: 'night',
  name: 'Midnight Harbor',
  mood: 'night',
  pads: [
    { s: 100, x: 0 }, { s: 300, x: -4 }, { s: 345, x: 4 }, { s: 560, x: 4 }, { s: 690, x: -4 }, { s: 790, x: 4 }, { s: 980, x: -4 },
    { s: 1080, x: 4 }, { s: 1260, x: -3 }, { s: 1370, x: 4 }, { s: 1470, x: 0 }, { s: 1700, x: -4 }, { s: 1790, x: 4 }, { s: 1880, x: 0 },
  ],
  coinLines: [
    { from: 60, to: 90, x: 4 }, { from: 222, to: 250, x: 0, lift: 3 }, { from: 360, to: 396, x: 4 }, { from: 570, to: 606, x: 3 },
    { from: 700, to: 742, x: -4 }, { from: 940, to: 970, x: -4 }, { from: 1090, to: 1130, x: 4 }, { from: 1270, to: 1296, x: -5 },
    { from: 1380, to: 1424, x: 4 }, { from: 1546, to: 1616, x: 0, lift: 6 }, { from: 1690, to: 1726, x: -4 }, { from: 1800, to: 1840, x: 5 },
  ],
  obstacles: [
    { s: 140, x: 3, kind: 'hay' }, { s: 143, x: -1, kind: 'hay' }, { s: 180, x: -5, kind: 'cone' }, { s: 180, x: -3, kind: 'cone' }, { s: 280, x: 1, kind: 'tyres' }, { s: 283, x: 4, kind: 'tyres' },
    { s: 320, x: -1, kind: 'hay' }, { s: 392, x: -3, kind: 'hay' }, { s: 410, x: 1, kind: 'tyres' }, { s: 480, x: -2, kind: 'hay' }, { s: 515, x: 3, kind: 'hay' }, { s: 590, x: -3, kind: 'tyres' },
    { s: 640, x: 0, kind: 'hay' }, { s: 643, x: -4, kind: 'hay' }, { s: 720, x: 2, kind: 'cone' }, { s: 720, x: 4, kind: 'cone' }, { s: 752, x: -2, kind: 'tyres' }, { s: 815, x: 0, kind: 'hay' },
    { s: 840, x: 4, kind: 'tyres' }, { s: 915, x: -3, kind: 'hay' }, { s: 935, x: 1, kind: 'cone' }, { s: 935, x: 3, kind: 'cone' }, { s: 1010, x: 3, kind: 'hay' }, { s: 1013, x: -1, kind: 'hay' },
    { s: 1055, x: -4, kind: 'tyres' }, { s: 1120, x: 0, kind: 'hay' }, { s: 1165, x: 3, kind: 'tyres' }, { s: 1210, x: -3, kind: 'hay' }, { s: 1235, x: 2, kind: 'cone' }, { s: 1235, x: 4, kind: 'cone' },
    { s: 1300, x: -1, kind: 'hay' }, { s: 1303, x: 3, kind: 'hay' }, { s: 1400, x: 0, kind: 'tyres' }, { s: 1435, x: 4, kind: 'hay' }, { s: 1660, x: 3, kind: 'hay' }, { s: 1680, x: -1, kind: 'tyres' },
    { s: 1730, x: 2, kind: 'hay' }, { s: 1733, x: -2, kind: 'hay' }, { s: 1768, x: 4, kind: 'cone' }, { s: 1820, x: -3, kind: 'hay' }, { s: 1850, x: 2, kind: 'tyres' }, { s: 1910, x: -4, kind: 'hay' },
    { s: 1913, x: 0, kind: 'hay' }, { s: 1945, x: 3, kind: 'tyres' },
  ],
};

export const COURSES = [bayCity, snowpeak, midnightHarbor];

function mirrored(course) {
  const swapX = (list) => list.map((item) => ({ ...item, x: -item.x }));
  const swapSide = (list) => list.map((item) => ({ ...item, side: -item.side }));
  return {
    ...course,
    flip: -course.flip,
    points: course.points.map(([x, y, z]) => [-x, y, z]),
    openings: swapSide(course.openings), shortcuts: swapSide(course.shortcuts),
    ramps: swapX(course.ramps),
  };
}
