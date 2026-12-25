// The light of each world: sky from top to horizon, sun or moon, water, and how much the windows and racers glow.
export const MOODS = {
  day: {
    sky: ['#2f8fd0', '#8fcbe8', '#cfe6ee'], haze: '#cfe6ee', stars: 0,
    ambient: ['#d9ecff', '#c9a98a', 1.75], sun: ['#fff0d2', 2.55], sunWay: [0.5, 0.95, 0.42],
    water: ['#1d86a8', '#4fc1cf'], hills: ['#9cc7b4', '#8dbdab', '#a9cfc0'], hillGlow: '#5c8f96',
    clouds: '#dfe9f2', cloudGlow: 0.35, windows: 0, selfLight: 0,
  },
  snow: {
    sky: ['#3d86cf', '#a5cdec', '#f6e2cd'], haze: '#dde6f1', stars: 0,
    ambient: ['#e4efff', '#a9b9da', 1.5], sun: ['#ffe0b4', 2.4], sunWay: [-0.55, 0.62, 0.5],
    clouds: '#e8eef6', cloudGlow: 0.35, windows: 0.85, selfLight: 0.14, peaks: '#c3cfe4',
  },
  night: {
    sky: ['#070d2b', '#1d2a68', '#6a4a92'], haze: '#3a3473', stars: 1,
    ambient: ['#7f8fe0', '#43366b', 1.5], sun: ['#a9bcff', 1.25], sunWay: [-0.45, 0.9, 0.5],
    water: ['#101c4f', '#3a4fa0'], hills: ['#2a2b62', '#24265a', '#30306a'], hillGlow: '#1d1a48',
    clouds: '#565aa0', cloudGlow: 0.3, windows: 1.5, selfLight: 0.42, headlight: true,
  },
};
