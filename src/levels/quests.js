// Who carries the keys (by their place in the room's list), where the star is, and anybody added to
// make up the numbers. Worked out by a program that had to get to them; see quest.js.
export const QUESTS = [
  { star: [1070, 330], keys: [0, 1, 3] }, // 1 MOONLIT COURTYARD
  { star: [890, 470], keys: [0, 1, 2] }, // 2 THE SIGNAL SPIRES
  { star: [1050, 870], keys: [0, 3, 5] }, // 3 THE AQUEDUCT
  {
    star: [1050, 270],
    keys: [0, 1, 2],
    add: [
      ['ninja', 870, 186],
      ['thrower', 530, 506],
    ],
  }, // 4 THE BELFRY
  { star: [430, 646], keys: [0, 1, 5] }, // 5 IVY CITADEL
  { star: [790, 370], keys: [0, 1, 2], add: [['ninja', 430, 266]] }, // 6 THE HOLLOW CAVERN
  { star: [710, 270], keys: [1, 3, 4] }, // 7 BROKEN WATCHTOWER
  { star: [610, 610], keys: [0, 1, 2], add: [['ninja', 790, 886]] }, // 8 UNDERGROUND RIVER
  { star: [750, 650], keys: [0, 1, 2], add: [['ninja', 550, 506]] }, // 9 THE PINNED BLADE
  {
    star: [810, 470],
    keys: [0, 1, 2],
    add: [
      ['ninja', 830, 626],
      ['thrower', 970, 526],
    ],
  }, // 10 SWINGING GORGE
  { star: [590, 210], keys: [1, 2, 4] }, // 11 LANTERN CAVERNS
  { star: [690, 310], keys: [1, 2, 3] }, // 12 WIND-CUT CLIFF
  { star: [650, 250], keys: [0, 1, 2] }, // 13 THE ROOFTOP MARKSMAN
  { star: [970, 230], keys: [0, 1, 2] }, // 14 CASTLE RESCUE
  { star: [790, 410], keys: [0, 1, 2] }, // 15 BASALT CATHEDRAL
  { star: [1030, 390], keys: [0, 1, 2], add: [['ninja', 550, 426]] }, // 16 THE RUNAWAY KEY
  { star: [790, 410], keys: [0, 1, 2] }, // 17 THE FALLEN KEEP
  { star: [1130, 150], keys: [2, 3, 6] }, // 18 ECHO CHAMBER
  { star: [1110, 410], keys: [0, 1, 2], add: [['ninja', 530, 426]] }, // 19 THE CROWN ROAD
  { star: [770, 410], keys: [1, 2] }, // 20 THE CYCLOPS COURT
  { star: [490, 210], keys: [0, 1, 3] }, // 21 THE LONG TERRACE
  { star: [490, 90], keys: [0, 1, 2] }, // 22 THE ROLLING DOWNS
  { star: [610, 250], keys: [0, 1, 3] }, // 23 SPIRE OF WREN
  { star: [490, 370], keys: [0, 1, 2], add: [['ninja', 1350, 1386]] }, // 24 THE SLIDING ROAD
  { star: [1550, 90], keys: [0, 1, 2] }, // 25 SPLINTERS
  { star: [1250, 710], keys: [0, 1, 2], add: [['ninja', 1370, 746]] }, // 26 THE FIRST RING
  { star: [1790, 90], keys: [1, 3, 4] }, // 27 THREE NAVES
  { star: [1030, 810], keys: [0, 1, 2] }, // 28 SEVEN PILLARS
  { star: [1030, 230], keys: [0, 1, 2], add: [['ninja', 550, 606]] }, // 29 BROKEN CROSSING
  { star: [1510, 590], keys: [0, 1, 2], add: [['ninja', 1990, 586]] }, // 30 THE HANGING LINE
  { star: [1370, 330], keys: [0, 1, 2] }, // 31 THE OLD QUARRY
  { star: [490, 170], keys: [0, 1, 2], add: [['ninja', 690, 126]] }, // 32 SNAIL TEMPLE
  { star: [1750, 370], keys: [0, 2, 3] }, // 33 THE STANDING TOWER
  {
    star: [510, 250],
    keys: [0, 1, 2],
    add: [
      ['ninja', 430, 266],
      ['thrower', 1170, 1006],
    ],
  }, // 34 LOW LANTERNS
  { star: [450, 90], keys: [0, 2, 4] }, // 35 THE SHELL STAGE
  { star: [1030, 310], keys: [0, 1, 2], add: [['ninja', 950, 186]] }, // 36 HANGING ROOST
  {
    star: [1110, 490],
    keys: [1, 2, 3],
    add: [
      ['ninja', 550, 206],
      ['thrower', 1250, 506],
      ['ninja', 1630, 426],
    ],
  }, // 37 THE TEA SERVICE
  { star: [1990, 90], keys: [0, 1, 4] }, // 38 STONES THAT TURN
  { star: [1370, 1146], keys: [1, 2, 3], add: [['ninja', 1050, 1146]] }, // 39 THREE HANDLES
  { star: [1130, 610], keys: [] }, // 40 TWO GATES
  { star: [450, 390], keys: [0, 1, 2] }, // 41 NESTED HALLS
  { star: [710, 370], keys: [0, 1, 2] }, // 42 FALLEN TIMBER
  { star: [1070, 570], keys: [0, 2, 3] }, // 43 IRON REEDS
  {
    star: [730, 110],
    keys: [0, 2, 3],
    add: [
      ['ninja', 1270, 766],
      ['thrower', 1010, 1286],
    ],
  }, // 44 THE LONG CHOIR
  { star: [2130, 290], keys: [0, 1, 3] }, // 45 ROCKFALL
  {
    star: [830, 310],
    keys: [0, 1, 2],
    add: [
      ['ninja', 1070, 186],
      ['thrower', 1250, 186],
    ],
  }, // 46 THE ICE CHIMNEY
  { star: [1030, 90], keys: [0, 1, 2] }, // 47 CURLED CANYON
  { star: [790, 150], keys: [0, 1, 3] }, // 48 SAND CLOCK
  {
    star: [1030, 790],
    keys: [1, 2, 3],
    add: [
      ['ninja', 1170, 666],
      ['thrower', 710, 666],
    ],
  }, // 49 DRIPSTONE
  { star: [1110, 890], keys: [1, 2, 4], add: [['ninja', 1010, 946]] }, // 50 ON A LEASH
  { star: [1290, 750], keys: [0, 2, 5] }, // 51 AN EMPTY HOUSE
  { star: [470, 210], keys: [0, 1, 2], add: [['ninja', 950, 246]] }, // 52 THE KEEPER'S ARCH
  { star: [1930, 110], keys: [0, 2, 3] }, // 53 BOWL WITHIN BOWL
  { star: [990, 150], keys: [0, 1, 2], add: [['ninja', 530, 206]] }, // 54 FROST BALCONIES
  { star: [610, 370], keys: [1, 2, 3] }, // 55 THE ORRERY
  { star: [1030, 310], keys: [0, 1, 2] }, // 56 HERON TOWERS
  { star: [570, 310], keys: [0, 1, 4], add: [['ninja', 610, 506]] }, // 57 THE ROPEWALK
  { star: [1670, 190], keys: [1, 4, 5] }, // 58 THE TWO WHEELS
  {
    star: [1330, 670],
    keys: [0, 1, 2],
    add: [
      ['ninja', 1970, 586],
      ['thrower', 2010, 586],
    ],
  }, // 59 THREE STONES TURNING
  { star: [590, 750], keys: [] }, // 60 THE OPEN HAND
  { star: [450, 210], keys: [0, 2, 3] }, // 61 THE PINCH
  { star: [1070, 110], keys: [0, 1, 3] }, // 62 LOOSE STONE
  { star: [450, 110], keys: [0, 1, 3] }, // 63 CORNER TO CORNER
  { star: [650, 430], keys: [0, 1, 2] }, // 64 THE TITAN'S CUP
  { star: [1830, 210], keys: [0, 2, 5] }, // 65 SEATS OF STONE
  { star: [890, 610], keys: [0, 1, 3] }, // 66 THE KEEL
  { star: [2110, 90], keys: [3, 4, 6] }, // 67 THE WIDE BASIN
  { star: [930, 230], keys: [0, 2, 3] }, // 68 ROOTS
  { star: [1030, 310], keys: [0, 1, 2] }, // 69 STORM PAGODA
  { star: [1230, 730], keys: [0, 1, 2], add: [['ninja', 1850, 586]] }, // 70 WIRE AND WEIGHT
  { star: [450, 110], keys: [0, 1, 5] }, // 71 TEN MOONS
  {
    star: [1150, 350],
    keys: [0, 2, 3],
    add: [
      ['ninja', 1170, 606],
      ['thrower', 990, 1006],
    ],
  }, // 72 CROWN OF STEPS
  { star: [1890, 390], keys: [0, 1, 5] }, // 73 FOUR TOWERS
  { star: [650, 130], keys: [0, 1, 2] }, // 74 MOONWELL
  { star: [1110, 90], keys: [0, 3, 4] }, // 75 WHEEL OF NIGHTS
  { star: [1030, 310], keys: [0, 1, 2] }, // 76 BOX OF WINTERS
  { star: [470, 290], keys: [0, 1, 3] }, // 77 BACK OF THE BEAST
  { star: [2270, 270], keys: [1, 2, 6] }, // 78 GREEN SEA
  {
    star: [1550, 670],
    keys: [0, 1, 2],
    add: [
      ['ninja', 2070, 666],
      ['thrower', 2110, 666],
    ],
  }, // 79 FROM VAULT TO VAULT
  { star: [1190, 550], keys: [] }, // 80 THE SKY WELL
  { star: [1150, 110], keys: [0, 1, 2], add: [['ninja', 1170, 166]] }, // 81 BATS IN THE ORCHARD
  { star: [630, 310], keys: [0, 1, 2] }, // 82 THE LONG SPINE
  { star: [630, 110], keys: [0, 3, 4] }, // 83 THE QUIET PYRAMID
  { star: [650, 230], keys: [0, 1, 2] }, // 84 FIVE SISTERS
  { star: [1450, 90], keys: [4, 5, 6], add: [['ninja', 1050, 846]] }, // 85 LAMPLIGHT HAIRPINS
  { star: [1610, 410], keys: [0, 1, 2], add: [['ninja', 1930, 466]] }, // 86 INSIDE THE CLOCK
  { star: [2070, 330], keys: [0, 1, 6] }, // 87 SAGGING BRIDGES
  { star: [710, 330], keys: [0, 1, 2] }, // 88 HANGING FIELDS
  { star: [1030, 310], keys: [0, 1, 2] }, // 89 ROPE AND ASH
  {
    star: [1450, 610],
    keys: [3, 4, 5],
    add: [
      ['ninja', 1650, 1226],
      ['thrower', 1070, 646],
      ['ninja', 850, 746],
    ],
  }, // 90 THE LAST HAUL
  { star: [1270, 90], keys: [2, 3, 6] }, // 91 MILL IN THE CLIFFS
  { star: [630, 190], keys: [0, 1, 2] }, // 92 SKIPPING STONES
  { star: [2030, 250], keys: [0, 3, 4] }, // 93 THREE RIBS
  { star: [510, 450], keys: [1, 2, 3] }, // 94 HIVE
  { star: [1130, 650], keys: [2, 3, 5, 6] }, // 95 ROUND ARCH ABBEY
  { star: [1030, 790], keys: [1, 2, 3] }, // 96 THE LAST SPAN
  { star: [1550, 790], keys: [2, 4, 5], add: [['ninja', 1430, 1506]] }, // 97 SWITCHBACK
  { star: [1790, 110], keys: [1, 2, 6] }, // 98 THE LEANING HALL
  { star: [1970, 810], keys: [0, 2, 3], add: [['ninja', 1730, 866]] }, // 99 EVERY KNOT YOU KNOW
  { star: [810, 630], keys: [] }, // 100 THE LAST ROOF
];
