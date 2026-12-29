// Fighter statistics by type. Behaviour built on them is in minds.js.
export const HASTE = { feet: 1.12, blade: 1.07 }; // how much brisker than their base numbers
const mind = (tier, data) => ({
  tier,
  posture: 60,
  hp: 1,
  speed: 190,
  reflex: 0, // chance to get the blade up against an opening they have not learned
  guard: 0, // share of neutral time spent behind a raised guard
  notice: 0.42, // suspicion needed before they are sure
  rest: 1.1, // pause after an attack
  evade: 0,
  feint: 0,
  punish: 0, // chance to lunge in when a cut misses them
  chainChance: 0.6, // how often a cut is followed by `chain`
  range: 62,
  spacing: [84, 128],
  moves: ['slash'],
  hurls: false, // sometimes throws the sword itself
  ...data,
});
export const MINDS = {
  novice: mind(0, {
    posture: 30,
    speed: 178,
    notice: 0.75,
    rest: 1,
    range: 92,
    spacing: [70, 150],
    moves: ['haymaker'],
  }),
  ninja: mind(1, {
    hurls: true,
    reflex: 0.6,
    guard: 0.55,
    evade: 0.35,
    speed: 204,
    rest: 1,
    punish: 0.55,
    chain: 'ankle',
    chainChance: 0.4,
    moves: ['slash', 'slash', 'ankle', 'lunge'],
  }),
  archer: mind(1, { ranged: true, posture: 35, evade: 0.3, speed: 82, moves: [] }),
  jetninja: mind(2, {
    hurls: true,
    punish: 0.45,
    reflex: 0.5,
    posture: 50,
    speed: 200,
    guard: 0.25,
    evade: 0.35,
    feint: 0.25,
    moves: ['stab', 'slash', 'dive'],
  }),
  assassin: mind(2, {
    hurls: true,
    punish: 0.6,
    reflex: 0.5,
    posture: 50,
    speed: 226,
    guard: 0.3,
    evade: 0.6,
    feint: 0.4,
    rest: 0.9,
    range: 74,
    spacing: [96, 150],
    moves: ['stab', 'ankle', 'lunge'],
  }),
  // Throws stars and will not be drawn into a sword fight. Parry the stars back, or corner it.
  thrower: mind(1, { ranged: true, posture: 35, evade: 0.8, speed: 208, moves: [] }),
  // Red blade, black cloak. What he does besides fence is in psion.js.
  psion: mind(3, {
    reflex: 0.7,
    posture: 95,
    hp: 3,
    speed: 176,
    guard: 0.5,
    evade: 0.3,
    feint: 0.12,
    rest: 0.95,
    range: 84,
    spacing: [92, 150],
    moves: ['whorl', 'scythe', 'tempest', 'helix'],
    chain: 'tempest',
  }),
  // A scythe on a long chain. It has to come back before it can go out again.
  sickle: mind(1, {
    posture: 50,
    speed: 158,
    evade: 0.6,
    rest: 1.05,
    range: 182,
    spacing: [108, 165],
    moves: ['cast', 'lash', 'whirl'],
    breaks: true, // knocked out of his hands, it is done for
  }),
  // A revolver: see gunslinger.js.
  gunslinger: mind(1, { ranged: true, posture: 40, evade: 0.7, speed: 150, moves: [], breaks: true }),
  // Kills at twice a sword's reach and cannot touch you inside it.
  spearman: mind(1, {
    posture: 55,
    speed: 168,
    evade: 0.55,
    guard: 0.35,
    reflex: 0.4,
    rest: 0.75,
    range: 120,
    spacing: [92, 132],
    moves: ['pike', 'pike', 'shaft'],
  }),
  // A wall from the front. Slow to turn, and open while the blade is out.
  bulwark: mind(1, {
    posture: 90,
    speed: 112,
    rest: 1.05,
    range: 48,
    spacing: [40, 78],
    moves: ['bash', 'jab'],
  }),
  // Two blades, three cuts at a time, no defence. Hurting it makes it worse.
  berserker: mind(1, {
    posture: 45,
    hp: 2,
    speed: 236,
    rest: 1.25,
    range: 60,
    spacing: [70, 120],
    moves: ['rend'],
  }),
  // The Unbroken. Nothing hurts it, nothing stops it, and it is never in a hurry.
  unbroken: mind(3, {
    posture: 999,
    hp: 9,
    speed: 54,
    rest: 0.7,
    range: 66,
    spacing: [30, 60],
    moves: ['toll', 'reap'],
  }),
  samurai: mind(3, {
    reflex: 0.82,
    posture: 110,
    hp: 3,
    speed: 128,
    guard: 0.72,
    feint: 0.25,
    rest: 0.8,
    range: 70,
    spacing: [66, 104],
    moves: ['slash', 'ankle', 'boot', 'sunder'],
    chain: 'return',
  }),
  // See rival.js. He draws on more of these moves at each meeting.
  rival: mind(3, {
    reflex: 0.68,
    posture: 90,
    hp: 3,
    speed: 212,
    guard: 0.5,
    evade: 0.35,
    feint: 0.25,
    punish: 0.55,
    rest: 0.8,
    range: 72,
    spacing: [72, 118],
    moves: ['slash', 'boot', 'stab', 'lunge', 'ankle', 'return', 'sunder', 'cleave'],
    chain: 'return',
    chainChance: 0.45,
  }),
  knight: mind(3, {
    reflex: 0.8,
    posture: 170,
    hp: 2,
    speed: 96,
    guard: 0.6,
    rest: 1,
    range: 74,
    spacing: [54, 96],
    moves: ['cleave', 'cleave', 'ankle', 'sunder'],
  }),
};
