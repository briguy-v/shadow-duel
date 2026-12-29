// Campaign order. Rooms 1-20 have a file each; every later book is one file. Books 6 to 11
// belong to one fighter each (run.js knows where they start).
import book2 from './book-2.js';
import book3 from './book-3.js';
import book4 from './book-4.js';
import book5 from './book-5.js';
import book6 from './book-6.js';
import book7 from './book-7.js';
import book8 from './book-8.js';
import book9 from './book-9.js';
import book10 from './book-10.js';
import book11 from './book-11.js';
import r01 from './01-moonlit-courtyard.js';
import r02 from './02-signal-spires.js';
import r03 from './03-aqueduct.js';
import r04 from './04-belfry.js';
import r05 from './05-ivy-citadel.js';
import r06 from './06-hollow-cavern.js';
import r07 from './07-broken-watchtower.js';
import r08 from './08-underground-river.js';
import r09 from './09-pinned-blade.js';
import r10 from './10-swinging-gorge.js';
import r11 from './11-lantern-caverns.js';
import r12 from './12-wind-cut-cliff.js';
import r13 from './13-rooftop-marksman.js';
import r14 from './14-castle-rescue.js';
import r15 from './15-basalt-cathedral.js';
import r16 from './16-runaway-key.js';
import r17 from './17-fallen-keep.js';
import r18 from './18-echo-chamber.js';
import r19 from './19-crown-road.js';
import r20 from './20-cyclops-court.js';
import { asDocument, blank, compile, paintRect, parseTiles, readRoom } from './format.js';

export const DOCUMENTS = [
  r01,
  r02,
  r03,
  r04,
  r05,
  r06,
  r07,
  r08,
  r09,
  r10,
  r11,
  r12,
  r13,
  r14,
  r15,
  r16,
  r17,
  r18,
  r19,
  r20,
  ...book2,
  ...book3,
  ...book4,
  ...book5,
  ...book6,
  ...book7,
  ...book8,
  ...book9,
  ...book10,
  ...book11,
].map(readRoom);
export const LAB = DOCUMENTS.length; // index of the training lab; the editor appends custom rooms after it

function trainingLab() {
  const tiles = parseTiles(blank());
  paintRect(tiles, 8, 46, 7, 5, '#');
  paintRect(tiles, 25, 42, 6, 9, '#');
  paintRect(tiles, 15, 30, 10, 2, '#');
  return {
    ...asDocument('TRAINING LAB', tiles, [
      { kind: 'spawn', c: 4, r: 50 },
      { kind: 'exit', c: 35, r: 50 },
    ]),
    sandbox: true,
    initialTime: 99999,
  };
}
export const ROOMS = [...DOCUMENTS, trainingLab()].map(compile);
