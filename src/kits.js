import { game, p } from './state.js';
import { award } from './style.js';

// Strings for everyone but the ninja (rhythm.js) and the boxer (karate.js). A path is the
// keys so far: S, D and E as they are, P for ↓ + E. Each step is a move in moves.js, or
// something only heroes.js can do, with the word the strip shows and, at the end of a
// string, what it is worth.
const step = (does, label, call) => ({ does, label, call });
export const KITS = {
  gunslinger: {
    S: step('shot', 'SHOOT'),
    SS: step('shot', 'SHOOT'),
    SSS: step('deadeye', 'DEAD EYE', ['DEAD EYE', 90]),
    SSD: step('spinwhip', 'SPIN WHIP', ['HIGH NOON', 110]),
    SD: step('buttlunge', 'BUTT LUNGE'),
    SDS: step('pointblank', 'POINT BLANK', ['SHOOT, SHOUT, SHOOT', 130]),
    SDD: step('hammer', 'HAMMER', ['PUT THE GUN AWAY', 100]),
    D: step('pistolwhip', 'PISTOL WHIP'),
    DD: step('backwhip', 'BACK WHIP'),
    DDD: step('hammer', 'HAMMER', ['PISTOL PETE', 90]),
    DDS: step('fanfire', 'FAN THREE', ['THREE FOR DINNER', 160]),
    DS: step('pointblank', 'POINT BLANK'),
    DSD: step('spinwhip', 'SPIN WHIP', ['KISS GOODNIGHT', 130]),
    DSS: step('fanfire', 'FAN THREE', ['EMPTY THE DRUM', 160]),
  },
  sickle: {
    S: step('whip', 'WHIP'),
    SS: step('upwhip', 'UP'),
    SSS: step('circle', 'CIRCLE'),
    SSSS: step('farfling', 'LET IT GO', ['LET IT GO', 130]),
    SSSD: step('gather', 'GATHER', ['ALL ABOARD', 140]),
    SSD: step('drag', 'DRAG IN'),
    SSDS: step('meteor', 'METEOR', ['REEL AND BREAK', 150]),
    SSDD: step('millstone', 'MILLSTONE', ['MILLSTONE', 160]),
    SD: step('drag', 'DRAG IN'),
    SDS: step('meteor', 'METEOR', ['HOOK, LINE, SINKER', 130]),
    SDD: step('gather', 'GATHER', ['GATHER ROUND', 110]),
    D: step('drag', 'DRAG IN'),
    DS: step('tail', 'TAIL WHIP'),
    DSS: step('meteor', 'METEOR', ['WHAT GOES UP', 140]),
    DSD: step('millstone', 'MILLSTONE', ['GRINDSTONE', 150]),
    DD: step('gather', 'GATHER'),
    DDS: step('millstone', 'MILLSTONE', ['ROUND UP', 150]),
    DDD: step('meteor', 'METEOR', ['LONG WAY DOWN', 120]),
  },
  elf: {
    S: step('arrow', 'ARROW'),
    SS: step('arrow', 'ARROW'),
    SSS: step('volley', 'THREE AT ONCE', ['THREE AT ONCE', 110]),
    SSD: step('leafspin', 'LEAF SPIN', ['LEAF ON THE WIND', 120]),
    SD: step('knifelunge', 'LUNGE'),
    SDS: step('backshot', 'LEAP AND SHOOT', ['NOTHING PERSONAL', 140]),
    SDD: step('leafspin', 'LEAF SPIN', ['CLOSE WORK', 110]),
    D: step('slice', 'KNIFE'),
    DD: step('backslice', 'BACK CUT'),
    DDD: step('leafspin', 'LEAF SPIN', ['FALLING LEAVES', 100]),
    DDS: step('volley', 'THREE AT ONCE', ['ONE EACH', 150]),
    DS: step('backshot', 'LEAP AND SHOOT', ['PARTING SHOT', 110]),
  },
  // The blade keeps its own rhythm; these are what his mind adds to it.
  psion: {
    S: step('blade', 'BLADE'),
    SS: step('blade', 'BLADE'),
    SSS: step('blade', 'BLADE'),
    SE: step('slam', 'SLAM', ['DOWN YOU GO', 110]),
    SSE: step('repulse', 'REPULSE', ['GET BACK', 130]),
    SSSE: step('nova', 'NOVA', ['SUPERNOVA', 220]),
    SP: step('pull', 'PULL'),
    SPS: step('maelstrom', 'MAELSTROM', ['BLACK HOLE', 190]),
    E: step('push', 'PUSH'),
    EE: step('slam', 'SLAM', ['TWICE FOR LUCK', 100]),
    ES: step('comet', 'COMET'),
    ESE: step('slam', 'SLAM', ['COMET AND CRATER', 180]),
    ESS: step('maelstrom', 'MAELSTROM', ['SHOOTING STAR', 180]),
    P: step('pull', 'PULL'),
    PS: step('maelstrom', 'MAELSTROM', ['COME AND SEE', 140]),
    PE: step('slam', 'SLAM', ['SIT DOWN', 120]),
    PP: step('pull', 'PULL'),
    PPE: step('nova', 'NOVA', ['TIDE OUT', 180]),
  },
};
const LINGER = 0.45; // how long a string waits for its next key once a move is over

export const kitPath = () => (game.sceneTime < p.kitUntil && p.kitPath) || '';
// What this key would do now, without doing it.
export function peekKit(token) {
  const kit = KITS[p.who],
    path = kitPath() + token;
  return kit?.[path] ? { path, ...kit[path] } : kit?.[token] ? { path: token, ...kit[token] } : null;
}
export function takeStep(next, seconds = 0.2) {
  p.kitPath = next.path;
  p.kitUntil = game.sceneTime + seconds + LINGER;
  if (next.call) award(...next.call);
}
export const dropString = () => (p.kitPath = '');
