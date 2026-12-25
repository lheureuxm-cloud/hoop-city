// The courts one can play on.
export const MAPS = [
  { id: 'park', n: 'Playground', sub: 'La rue, la nuit', back: '#0b0e18', fog: '#141626', thick: .0042, leaf: [1.35, .98, .95], sky: .62, bounce: [.30, .075, .07] },
  { id: 'pole', n: 'Pôle Nord', sub: 'Terrain de glace', ice: 1, back: '#0a1730', fog: '#1c3a5c', thick: .0052, leaf: [.55, .62, .62], sky: .85, bounce: [.17, .27, .36] },
];
export const MAP = Object.fromEntries(MAPS.map(m => [m.id, m])), okMap = id => MAP[id] ? id : 'park';
