// The courts one can play on.
export const MAPS = [
  { id: 'arena', n: 'Arena', sub: 'La grande salle', salle: 1, wood: 1, back: '#050608', fog: '#0a0b10', thick: .0045, box: [12.2, -9.2, 17.5, 15.5], cone: .80, bounce: [.2, .15, .1] },
  { id: 'park', n: 'Playground', sub: 'La rue, la nuit', back: '#0b0e18', fog: '#141626', thick: .0042, box: [12.9, -8.6, 15.6, 16], leaf: [.78, .56, .44], sky: .62, bounce: [.24, .08, .075] },
  { id: 'pole', n: 'Pôle Nord', sub: 'Terrain de glace', ice: 1, back: '#0a1730', fog: '#1c3a5c', thick: .0052, box: [12.9, -8.6, 15.6, 16], leaf: [.55, .62, .62], sky: .85, bounce: [.17, .27, .36] },
  { id: 'gym', n: 'Mon gymnase', sub: 'Privé, à ton goût', gym: 1, wood: 1, back: '#0b0c10', fog: '#23252d', thick: .0008, box: [11.9, -9.5, 14.6, 16], cone: .80, bounce: [.2, .15, .1] },
];
export const MAP = Object.fromEntries(MAPS.map(m => [m.id, m])), okMap = id => MAP[id] ? id : 'park';
