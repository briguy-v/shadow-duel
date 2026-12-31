import { createDice } from '../../engine/core/index.js';

// Chance that matters to a fight comes from here, never from Math.random: seeded the
// same, with the same keys pressed on the same ticks, a run plays out exactly again.
const dice = createDice();
export const seedDice = dice.seed,
  rand = dice.next;
