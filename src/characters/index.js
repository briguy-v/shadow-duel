import boxer from './boxer/index.js';
import cowboy from './cowboy/index.js';
import elf from './elf/index.js';
import ninja from './ninja/index.js';
import psychic from './psychic/index.js';
import scythe from './scythe/index.js';
import shaman from './shaman/index.js';
import { createRoster } from '../engine/characters/index.js';

// Everyone who can be played, in the order they are offered. To add one: a folder like the others,
// and his name here. What every field means is in README.md.
export const roster = createRoster({
  needs: ['name', 'ink', 'about', 'keys', 'skills', 'controls'],
  defaults: {
    ink: '#ffd76a',
    guard: 'KeyE',
    keeps: false,
    pace: { run: 1, quick: 1, dash: 1 },
    hop: { jump: 1, float: 1, reach: 1, drop: 1, again: 0 },
    reach: 1,
    words: { S: 'STRIKE', A: 'OWN', D: 'THROW', E: 'GUARD', W: 'HOOK' },
    rooms: [],
  },
});
for (const one of [ninja, cowboy, scythe, psychic, elf, boxer, shaman]) roster.define(one);

export const FIGHTERS = roster.entries;
