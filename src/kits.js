import { markPress } from './rhythm.js';
import { game, p } from './state.js';
import { award } from './style.js';

// Strings for everyone but the ninja (rhythm.js) and the boxer (karate.js). A path is the
// keys so far: S and D as they are, u and l for S with ↑ or ↓, w and x for D with ↑ or ↓, and for
// the psychic E is his A and P is ↓ + A. Each step is a move in moves.js, or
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
    SSSu: step('cyclone', 'CYCLONE', ['TWISTER', 170]),
    SSu: step('cyclone', 'CYCLONE'),
    SSuS: step('meteor', 'METEOR', ['EYE OF THE STORM', 190]),
    SSuD: step('wrecker', 'OVER THE SHOULDER', ['WEATHER WARNING', 210]),
    SSul: step('propeller', 'PROPELLER', ['CHOPPER DOWN', 230]),
    SSD: step('drag', 'DRAG IN'),
    SSDS: step('meteor', 'METEOR', ['REEL AND BREAK', 150]),
    SSDD: step('wrecker', 'OVER THE SHOULDER', ['LOST PROPERTY', 190]),
    SSDl: step('skiprope', 'SKIP ROPE', ['MIND YOUR FEET', 160]),
    Sl: step('skiprope', 'SKIP ROPE'),
    SlS: step('cyclone', 'CYCLONE'),
    SlSS: step('twinfang', 'TWO BITES', ['HOP, SPIN, BITE', 220]),
    SlSD: step('zip', 'ZIP IN', ['PLAYGROUND RULES', 200]),
    SlD: step('zip', 'ZIP IN', ['SKIP TO THE END', 140]),
    SD: step('drag', 'DRAG IN'),
    SDS: step('meteor', 'METEOR', ['HOOK, LINE, SINKER', 130]),
    SDD: step('wrecker', 'OVER THE SHOULDER', ['RETURN TO SENDER', 150]),
    SDu: step('tail', 'TAIL WHIP'),
    SDuS: step('twinfang', 'TWO BITES', ['CAUGHT AND BITTEN', 190]),
    D: step('drag', 'DRAG IN'),
    DS: step('tail', 'TAIL WHIP'),
    DSS: step('meteor', 'METEOR', ['WHAT GOES UP', 140]),
    DSu: step('cyclone', 'CYCLONE'),
    DSuS: step('propeller', 'PROPELLER', ['GOING UP, COMING DOWN', 230]),
    DSD: step('millstone', 'MILLSTONE', ['GRINDSTONE', 150]),
    DD: step('zip', 'ZIP IN'),
    DDS: step('twinfang', 'TWO BITES', ['MEET IN THE MIDDLE', 160]),
    DDD: step('wrecker', 'OVER THE SHOULDER', ['WRECKING BALL', 190]),
    DDl: step('skiprope', 'SKIP ROPE'),
    DDlS: step('millstone', 'MILLSTONE', ['UNINVITED GUEST', 220]),
    u: step('fling', 'THROW'),
    uS: step('twinfang', 'TWO BITES', ['YO-YO', 110]),
    uD: step('zip', 'ZIP IN'),
    uDS: step('circle', 'CIRCLE'),
    uDSS: step('millstone', 'MILLSTONE', ['HERE I AM', 210]),
    uu: step('cyclone', 'CYCLONE', ['UP AND AWAY', 100]),
    l: step('circle', 'CIRCLE'),
    lS: step('upwhip', 'UP'),
    lSS: step('meteor', 'METEOR', ['SPINNING TOP', 140]),
    lD: step('gather', 'GATHER'),
    lDS: step('millstone', 'MILLSTONE', ['DRAW THE NET', 190]),
    lDu: step('cyclone', 'CYCLONE', ['WHIRLPOOL', 180]),
    ll: step('skiprope', 'SKIP ROPE'),
    llS: step('propeller', 'PROPELLER', ['JUMP, JUMP, CHOP', 200]),
    w: step('zip', 'ZIP IN'),
    wS: step('twinfang', 'TWO BITES', ['FIRST CLASS POST', 130]),
    wD: step('wrecker', 'OVER THE SHOULDER', ['IN AND OUT', 150]),
    x: step('gather', 'GATHER'),
    xS: step('millstone', 'MILLSTONE', ['ROUND UP', 150]),
    xu: step('cyclone', 'CYCLONE', ['HAY BALER', 170]),
  },
  elf: {
    S: step('arrow', 'ARROW'),
    SS: step('arrow', 'ARROW'),
    SSS: step('pin', 'PIN', ['PINNED TO THE SPOT', 70]),
    SSSS: step('skip', 'TRICK SHOT', ['ROUND THE CORNER', 110]),
    SSSD: step('vault', 'VAULT', ['STAY THERE, COMING OVER', 170]),
    SSu: step('lob', 'FROM ABOVE', ['MIND YOUR HEAD', 110]),
    SSD: step('bowcrack', 'BOW'),
    SSDS: step('backshot', 'LEAP AND SHOOT', ['HELLO, GOODBYE', 150]),
    SSDD: step('bowtrip', 'BOW SWEEP', ['OFF YOUR FEET', 140]),
    Su: step('lob', 'FROM ABOVE', ['ACORN', 80]),
    SuS: step('split', 'STRAIGHT THROUGH', ['HIGH AND LEVEL', 150]),
    Sl: step('slideshot', 'SLIDE SHOT'),
    SlS: step('split', 'STRAIGHT THROUGH', ['THROUGH AND THROUGH', 140]),
    SlD: step('dagger', 'STAB', ['LOW AND CLOSE', 130]),
    Slu: step('lob', 'FROM ABOVE', ['ROOTS AND BRANCHES', 170]),
    SD: step('dagger', 'STAB'),
    SDS: step('backshot', 'LEAP AND SHOOT', ['NOTHING PERSONAL', 120]),
    SDD: step('vault', 'VAULT', ['OVER AND OUT', 140]),
    SDDS: step('pin', 'PIN', ['BACK TO BACK', 180]),
    D: step('dagger', 'STAB'),
    DS: step('backshot', 'LEAP AND SHOOT', ['PARTING SHOT', 110]),
    DSS: step('pin', 'PIN', ['AND STAY THERE', 140]),
    DSu: step('lob', 'FROM ABOVE', ['LOOK UP', 150]),
    DSD: step('vault', 'VAULT', ['LEAPFROG', 160]),
    DD: step('bowcrack', 'BOW'),
    DDS: step('skip', 'TRICK SHOT', ['SKIPPING STONES', 140]),
    DDD: step('vault', 'VAULT'),
    DDDS: step('split', 'STRAIGHT THROUGH', ['SILVER LEAF', 200]),
    DDl: step('slideshot', 'SLIDE SHOT', ['UNDERGROWTH', 150]),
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
// Is there a string that goes on this way, or would this key start again?
export const kitGoes = (token) => !!KITS[p.who]?.[kitPath() + token] && !!kitPath();
export function takeStep(next, seconds = 0.2) {
  markPress(next.path.at(-1), next.path.length === 1, seconds, LINGER);
  p.kitPath = next.path;
  p.kitUntil = game.sceneTime + seconds + LINGER;
  if (next.call) award(...next.call);
}
export const dropString = () => (p.kitPath = '');
