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
  { star: [1430, 730], keys: [0, 3, 4] }, // 101 FIRST SNOW
  { star: [1690, 890], keys: [0, 1, 3] }, // 102 THE LAUNDRY LINE
  { star: [890, 810], keys: [0, 4, 5] }, // 103 REEDS
  { star: [1710, 810], keys: [0, 1, 3, 4] }, // 104 GATE OF TWO SWORDS
  { star: [1570, 710], keys: [0, 1, 3] }, // 105 HIM
  { star: [1010, 430], keys: [0, 3, 4] }, // 106 THE FAR BUTTON
  { star: [630, 326], keys: [1, 3, 4] }, // 107 BELL RINGERS
  { star: [2030, 590], keys: [0, 5, 6] }, // 108 PAPER LANTERNS
  { star: [690, 470], keys: [0, 1, 3] }, // 109 BAMBOO CHIMNEYS
  { star: [1770, 710], keys: [1, 2, 3] }, // 110 SHARKS
  { star: [1730, 650], keys: [1, 2, 4] }, // 111 THE STOLEN KEY
  { star: [490, 310], keys: [1, 2, 6, 7] }, // 112 PAPER WALLS
  {
    star: [650, 630],
    keys: [0, 1, 2],
    add: [
      ['ninja', 1490, 1006],
      ['thrower', 1150, 506],
      ['ninja', 1090, 946],
    ],
  }, // 113 BOTH SIDES OF THE MIRROR
  { star: [1190, 550], keys: [0, 2, 3, 9] }, // 114 STAIRS OF THE THOUSAND ARROWS
  { star: [2710, 430], keys: [0, 1, 5] }, // 115 HANGING GARDENS
  { star: [1230, 850], keys: [0, 1, 6, 9] }, // 116 ARROW ALLEY
  { star: [1950, 810], keys: [1, 3, 5] }, // 117 A VISITOR WITH A HAT
  { star: [1350, 950], keys: [0, 1, 3] }, // 118 THE KNIFE GRINDER
  { star: [2610, 530], keys: [0, 2, 7, 8] }, // 119 CROWDED ROOFTOPS
  { star: [1690, 690], keys: [0, 1, 3] }, // 120 CHAIN LIGHTNING
  { star: [530, 470], keys: [6, 7, 8] }, // 121 UNDER THE FLOORBOARDS
  { star: [1750, 910], keys: [1, 2, 3] }, // 122 FOUR HORSES
  { star: [770, 570], keys: [1, 2, 6] }, // 123 STEPPING ON HEADS
  { star: [1370, 970], keys: [0, 3, 4, 5] }, // 124 THE EMPTY SCABBARD
  {
    star: [1370, 750],
    keys: [1, 2, 3],
    add: [
      ['ninja', 2810, 1006],
      ['thrower', 2690, 666],
    ],
  }, // 125 THE BOY WHO STAYED
  { star: [630, 526], keys: [0, 2, 3] }, // 126 PORTRAIT OF A FALL
  { star: [910, 630], keys: [0, 2, 3] }, // 127 OLD FRIENDS
  { star: [570, 710], keys: [0, 1, 5, 7] }, // 128 EIGHT RHYTHMS
  { star: [650, 710], keys: [0, 4, 5, 7] }, // 129 THE STAR IN THE WELL
  { star: [1530, 770], keys: [0, 3, 5] }, // 130 ONLY ONE SHADOW
  { star: [1210, 830], keys: [1, 3, 5] }, // 131 SIX IS PLENTY
  { star: [650, 370], keys: [1, 2, 6] }, // 132 WATER TOWER
  { star: [950, 910], keys: [0, 1, 2] }, // 133 PEW, PEW, PEWTER
  { star: [1350, 670], keys: [0, 1, 2] }, // 134 TIN CANS
  { star: [1310, 970], keys: [3, 4, 6] }, // 135 STAGECOACH
  { star: [1570, 810], keys: [0, 2, 4] }, // 136 THE OTHER HAT
  { star: [1070, 750], keys: [0, 1, 5, 8] }, // 137 SAWDUST
  { star: [1450, 750], keys: [0, 1, 2] }, // 138 ROPE TRICK
  { star: [1630, 590], keys: [1, 2, 3, 6] }, // 139 OTHER SIDE OF THE GAP
  { star: [1030, 750], keys: [0, 6, 7, 8] }, // 140 EMPTY CHAMBERS
  { star: [1610, 830], keys: [0, 10, 12, 14] }, // 141 BETWEEN TWO TRAINS
  {
    star: [650, 650],
    keys: [0, 1, 2],
    add: [
      ['ninja', 1570, 666],
      ['thrower', 790, 506],
      ['ninja', 450, 586],
    ],
  }, // 142 TEN PACES
  { star: [1890, 650], keys: [0, 1, 3, 8] }, // 143 HIGH NOON STREET
  { star: [1370, 1070], keys: [0, 2, 5, 7] }, // 144 MINE CART
  { star: [1510, 810], keys: [0, 4, 6, 7] }, // 145 WANTED, ALL OF YOU
  { star: [530, 670], keys: [3, 4, 9, 10] }, // 146 COFFIN CORNER
  { star: [1130, 750], keys: [0, 3, 5, 8] }, // 147 BOX CANYON
  { star: [1610, 770], keys: [0, 3, 5, 7] }, // 148 THE HANGING TREE
  { star: [1430, 1090], keys: [0, 2, 5] }, // 149 THREE OF A KIND
  { star: [1590, 630], keys: [0, 1, 2], add: [['ninja', 1510, 626]] }, // 150 BIRD SHOT
  { star: [1510, 690], keys: [0, 4, 5] }, // 151 DUST DEVILS
  { star: [1890, 550], keys: [0, 3, 4, 9] }, // 152 THE LONG TRAIN
  { star: [1110, 630], keys: [0, 1, 2, 7] }, // 153 THE UNDERTAKER
  { star: [1070, 310], keys: [0, 1, 3] }, // 154 HOUSE OF GLASS
  {
    star: [1190, 590],
    keys: [1, 2, 3],
    add: [
      ['ninja', 1330, 1026],
      ['thrower', 1070, 606],
    ],
  }, // 155 HIGHER GROUND
  { star: [1910, 770], keys: [2, 3, 4] }, // 156 SPLINTER BRIDGE
  { star: [1250, 810], keys: [0, 4, 5, 6] }, // 157 MIDNIGHT AT NOON
  { star: [1730, 770], keys: [0, 1, 4, 7] }, // 158 OFF THE ROOF, ON THE HORSE
  { star: [890, 530], keys: [0, 6, 7, 9] }, // 159 LAST MAN IN TOWN
  { star: [2090, 850], keys: [0, 2, 3] }, // 160 THE LAST BULLET
  { star: [1310, 1010], keys: [0, 1, 6] }, // 161 WIND IT UP
  { star: [1710, 890], keys: [0, 1, 2] }, // 162 A IS FOR ANCHOR
  { star: [1650, 670], keys: [1, 3, 5] }, // 163 LINK BY LINK
  { star: [830, 330], keys: [0, 4, 5] }, // 164 HELICOPTER
  { star: [590, 590], keys: [0, 4, 8, 10] }, // 165 TOO CLOSE
  { star: [850, 410], keys: [0, 1, 2] }, // 166 THE OTHER HALF OF THE CHAIN
  { star: [1210, 630], keys: [0, 2, 3, 10] }, // 167 EVERYBODY AT ONCE
  { star: [1450, 810], keys: [0, 5, 6, 7] }, // 168 FISHING OFF THE ROOF
  { star: [1210, 630], keys: [0, 1, 2], add: [['ninja', 1190, 626]] }, // 169 TRAPEZE
  { star: [1790, 810], keys: [1, 2, 5, 8] }, // 170 HOP, SPIN, BITE
  { star: [1490, 550], keys: [2, 5, 6, 7] }, // 171 THE WINCH
  {
    star: [650, 570],
    keys: [0, 1, 2],
    add: [
      ['ninja', 1490, 846],
      ['thrower', 730, 586],
      ['ninja', 550, 566],
    ],
  }, // 172 TUG OF WAR
  { star: [1350, 570], keys: [2, 3, 5] }, // 173 COME DOWN HERE
  { star: [1610, 910], keys: [0, 2, 5] }, // 174 UNDERGROUND RIVER, DRY
  { star: [2410, 710], keys: [0, 1, 6, 7] }, // 175 THREE HATS
  { star: [690, 1050], keys: [1, 3, 7, 10] }, // 176 OVER THE SHOULDER
  { star: [510, 290], keys: [0, 1, 3] }, // 177 THE BELL TOWER
  { star: [650, 530], keys: [0, 1, 5] }, // 178 SPIRE
  { star: [1570, 810], keys: [0, 3, 6] }, // 179 WHOSE GUN IS THIS
  { star: [1150, 830], keys: [0, 1, 2], add: [['ninja', 970, 766]] }, // 180 BATTING PRACTICE
  { star: [1930, 250], keys: [1, 2, 3] }, // 181 THE MILL
  { star: [2130, 730], keys: [0, 1, 2] }, // 182 THE LONG SWING
  { star: [1370, 630], keys: [0, 3, 7, 8] }, // 183 BOULDER SEASON
  { star: [1270, 630], keys: [0, 3, 5] }, // 184 A NET WITH HOLES IN IT
  { star: [1150, 430], keys: [0, 1, 2], add: [['ninja', 1170, 446]] }, // 185 KNOTS
  { star: [1370, 450], keys: [0, 1, 4, 6] }, // 186 THE CRANE
  { star: [1730, 650], keys: [0, 1, 13, 16] }, // 187 THE WHOLE VILLAGE
  { star: [1170, 570], keys: [0, 1, 2, 6] }, // 188 THE OTHER CHAIN
  { star: [970, 2270], keys: [2, 3, 4, 7] }, // 189 WHAT THE ANCHOR SAW
  { star: [2310, 690], keys: [0, 1, 2] }, // 190 THE LAST LINK
  { star: [1170, 750], keys: [0, 1, 2] }, // 191 WEIGHTLESS
  { star: [1350, 750], keys: [0, 4, 5, 7] }, // 192 A LITTLE SHOVE
  { star: [1810, 650], keys: [0, 1, 2] }, // 193 SMOKE ACROSS
  { star: [1170, 230], keys: [0, 1, 2] }, // 194 WALL, AND THEN NOT WALL
  { star: [1170, 750], keys: [0, 2, 4] }, // 195 ABOVE THE GUNS
  { star: [2190, 550], keys: [0, 1, 4] }, // 196 THE ONE ACROSS THE ROOM
  { star: [1350, 910], keys: [0, 2, 5, 8] }, // 197 CARRY THAT FOR ME
  { star: [650, 670], keys: [0, 3, 4] }, // 198 UP THE WELL
  { star: [1270, 410], keys: [0, 1] }, // 199 STILL WATER
  { star: [2050, 390], keys: [1, 3, 4, 8] }, // 200 TELEKINESIS FOR BEGINNERS
  { star: [570, 530], keys: [1, 3, 6] }, // 201 SMALL HOURS
  {
    star: [1150, 730],
    keys: [0, 1, 2],
    add: [
      ['ninja', 1790, 1006],
      ['thrower', 910, 1006],
      ['ninja', 1570, 1006],
    ],
  }, // 202 MEDITATION
  { star: [530, 410], keys: [2, 4, 7, 9] }, // 203 BEHIND SOMEBODY ELSE
  { star: [1370, 1010], keys: [1, 7, 12, 14] }, // 204 BOWLING
  {
    star: [930, 770],
    keys: [1, 2, 3],
    add: [
      ['ninja', 1830, 926],
      ['thrower', 930, 786],
    ],
  }, // 205 STARLINGS
  { star: [1830, 690], keys: [0, 5, 6, 7] }, // 206 THE ELF KING, POSSIBLY
  { star: [810, 630], keys: [0, 4, 6, 8] }, // 207 MIND THE PITS
  { star: [1770, 450], keys: [0, 2, 3] }, // 208 PILLAR TO POST
  { star: [1950, 910], keys: [2, 3, 4] }, // 209 MIND OVER MATTER OVER MIND
  { star: [1510, 690], keys: [1, 4, 6, 10] }, // 210 THE TIDE
  { star: [1670, 310], keys: [0, 1, 6, 8] }, // 211 NOBODY IS HEAVY
  { star: [1730, 690], keys: [1, 3, 4] }, // 212 THUNDERHEAD
  { star: [530, 2130], keys: [1, 4, 7, 9] }, // 213 SEVEN FLOORS DOWN
  { star: [1130, 250], keys: [0, 2, 3] }, // 214 THE CLOCK FROM INSIDE
  { star: [1890, 690], keys: [0, 1, 2], add: [['ninja', 3350, 866]] }, // 215 TWO MINDS
  { star: [1450, 670], keys: [0, 2, 3] }, // 216 OUT OF THE BASEMENT WINDOW
  { star: [1310, 690], keys: [1, 3, 4] }, // 217 EVERY CHAIR TAKEN
  { star: [1070, 670], keys: [0, 1, 4, 5] }, // 218 THREE OF THE SAME MIND
  { star: [1110, 1690], keys: [5, 8, 9, 11] }, // 219 EVENT HORIZON
  { star: [2410, 430], keys: [0, 1, 2], add: [['ninja', 1370, 886]] }, // 220 BE STILL
  { star: [1250, 830], keys: [0, 1, 3] }, // 221 LONG GRASS
  { star: [970, 670], keys: [1, 5, 6] }, // 222 BEHIND YOU
  { star: [1650, 570], keys: [0, 1, 3] }, // 223 TWO TREES AND A STREAM
  { star: [1210, 710], keys: [6, 7, 8] }, // 224 TREETOPS
  { star: [1610, 570], keys: [1, 2, 4, 6] }, // 225 HEDGE MAZE
  { star: [2070, 590], keys: [0, 1, 5] }, // 226 THE OTHER ONE IN THE WOODS
  { star: [1370, 550], keys: [3, 5, 6, 15] }, // 227 RAIN OF ARROWS
  { star: [1390, 850], keys: [1, 3, 6] }, // 228 QUIET, PLEASE
  { star: [1550, 850], keys: [0, 1, 4, 8] }, // 229 NOBODY HOME
  { star: [1210, 810], keys: [1, 2, 7, 9] }, // 230 ACORN DROP
  { star: [1390, 490], keys: [0, 1, 4] }, // 231 THE WIND FARM
  {
    star: [1750, 650],
    keys: [0, 1, 2],
    add: [
      ['ninja', 2470, 1006],
      ['thrower', 750, 766],
      ['ninja', 2210, 1006],
    ],
  }, // 232 WHICH OF US IS HIDING
  { star: [2430, 1006], keys: [20, 23, 26, 29] }, // 233 BLOT OUT THE SUN
  { star: [1370, 570], keys: [2, 5, 6] }, // 234 SIX MARKS
  { star: [1730, 770], keys: [2, 4, 6] }, // 235 STEPPING STONES
  { star: [1390, 910], keys: [0, 2, 6] }, // 236 THE POACHERS
  { star: [1230, 1530], keys: [6, 7, 8, 9] }, // 237 OWL LIGHT
  { star: [1950, 550], keys: [0, 2, 6, 8] }, // 238 OVER THE GARDEN WALL
  { star: [1910, 690], keys: [0, 1, 4] }, // 239 MARKSMAN, MARKSMAN
  { star: [1230, 730], keys: [0, 1, 7, 8] }, // 240 A KNIFE IN THE ORCHARD
  { star: [850, 410], keys: [0, 3, 5, 7] }, // 241 DOWN THE HOLLOW OAK
  { star: [1710, 730], keys: [0, 1, 2] }, // 242 HOUNDS
  { star: [1650, 1230], keys: [5, 8, 10, 12] }, // 243 ONE AT A TIME
  { star: [1150, 610], keys: [1, 5, 6, 7] }, // 244 MOONLIT GLASSHOUSE
  { star: [1370, 810], keys: [0, 1, 2], add: [['ninja', 1610, 1006]] }, // 245 TWO OF YOU
  { star: [2130, 730], keys: [1, 3, 5] }, // 246 THE FERRY, UNDER FIRE
  { star: [2070, 650], keys: [0, 1, 6] }, // 247 THE UNINVITED
  { star: [810, 870], keys: [2, 6, 8, 12] }, // 248 THE KING'S FOREST
  { star: [1990, 950], keys: [0, 2, 5, 6] }, // 249 UNDER THE ROOTS
  { star: [1450, 590], keys: [0, 1, 3] }, // 250 ONE LAST ARROW
  { star: [1130, 750], keys: [0, 1, 2] }, // 251 FIRST BELL
  { star: [1410, 250], keys: [0, 1, 4] }, // 252 THE SPRUNG FLOOR
  { star: [1410, 630], keys: [0, 1, 3] }, // 253 LEAVE THE GROUND
  { star: [1690, 710], keys: [1, 3, 5] }, // 254 THE END OF THE PIER
  { star: [490, 90], keys: [0, 1, 2] }, // 255 WASHING LINES
  { star: [1330, 1010], keys: [0, 2, 5, 8] }, // 256 LOW CEILING
  { star: [1510, 710], keys: [0, 4, 5] }, // 257 SQUARE OF STEPS
  { star: [1730, 650], keys: [1, 2, 3] }, // 258 SPARRING PARTNER
  { star: [1790, 250], keys: [1, 2, 4] }, // 259 LOW WATER
  { star: [1170, 350], keys: [2, 3, 7, 9] }, // 260 UPSTAIRS NEIGHBOURS
  { star: [810, 630], keys: [0, 2, 5, 9] }, // 261 TRAMPOLINE CLUB
  { star: [1010, 906], keys: [2, 3, 6] }, // 262 HOLD THIS FOR ME
  { star: [1610, 830], keys: [2, 5, 7, 8] }, // 263 THE OLD GYM
  {
    star: [1810, 830],
    keys: [0, 1, 2],
    add: [
      ['ninja', 1810, 846],
      ['thrower', 2390, 1006],
      ['ninja', 1430, 946],
    ],
  }, // 264 YOURSELF, IN THE BLUE CORNER
  { star: [1510, 170], keys: [1, 2, 4] }, // 265 ROOF TO ROOF
  { star: [1650, 710], keys: [0, 1, 2, 7] }, // 266 SHIP IN BAD WEATHER
  { star: [870, 650], keys: [0, 1, 4] }, // 267 HE BROUGHT A GUN
  { star: [890, 150], keys: [1, 2, 4] }, // 268 WHERE THEY BET
  { star: [1050, 890], keys: [0, 2, 4, 11] }, // 269 LOCKER ROOM
  { star: [1390, 750], keys: [1, 8, 9, 10] }, // 270 MEAN STREETS
  { star: [450, 90], keys: [0, 1, 3] }, // 271 PILES AND BOATS
  { star: [1210, 1050], keys: [0, 2, 5] }, // 272 CHAIN GANG
  { star: [1530, 290], keys: [0, 1, 5] }, // 273 THE LONG ROUND
  { star: [770, 650], keys: [0, 2, 4, 5] }, // 274 TOP ROPE
  { star: [590, 90], keys: [1, 2, 5] }, // 275 CHIMNEY POTS
  { star: [1410, 750], keys: [0, 4, 5, 7] }, // 276 HEAVYWEIGHTS
  { star: [1570, 90], keys: [0, 2, 6] }, // 277 LAST STEPS DOWN
  { star: [870, 530], keys: [0, 1, 2], add: [['ninja', 710, 586]] }, // 278 TWO ROUNDS LATER
  { star: [550, 90], keys: [0, 1, 5] }, // 279 EIGHT LIMBS
  { star: [2550, 390], keys: [0, 1, 2], add: [['ninja', 2550, 406]] }, // 280 THE LAST ROUND
  { star: [1350, 590], keys: [0, 1, 2] }, // 281 FIRST FEATHERS
  { star: [1290, 810], keys: [0, 1, 2] }, // 282 GOOD DOG
  { star: [1830, 990], keys: [0, 3, 5] }, // 283 A WORD IN YOUR EAR
  { star: [1150, 630], keys: [1, 2, 3] }, // 284 MUSHROOM SEASON
  { star: [2110, 730], keys: [0, 1, 2] }, // 285 THE STAG
  { star: [1510, 790], keys: [0, 1, 3] }, // 286 YOU, WITH ANTLERS
  { star: [1570, 1070], keys: [0, 1, 3], add: [['ninja', 1070, 1186]] }, // 287 ROOKERY
  { star: [1790, 1010], keys: [0, 1, 2] }, // 288 IN ANOTHER MAN'S SHOES
  { star: [770, 590], keys: [0, 3, 4] }, // 289 LONG WAY UP FOR A PEAR
  { star: [2370, 910], keys: [1, 2, 4] }, // 290 SMALL DRAGON
  { star: [1910, 750], keys: [0, 2, 3] }, // 291 THE SUNKEN WOOD
  {
    star: [2430, 610],
    keys: [0, 1, 2],
    add: [
      ['ninja', 2790, 866],
      ['thrower', 2430, 606],
    ],
  }, // 292 WHAT THE FOREST THINKS OF YOU
  { star: [1670, 630], keys: [0, 1, 4] }, // 293 HARVEST FAIR
  { star: [2370, 570], keys: [0, 1, 2], add: [['ninja', 2450, 586]] }, // 294 MIDNIGHT ZOO
  { star: [1970, 670], keys: [2, 4, 6] }, // 295 THE AQUEDUCT ROAD
  { star: [2970, 890], keys: [1, 3, 4] }, // 296 THE COWBOY AND THE CROW
  { star: [850, 510], keys: [2, 3, 4] }, // 297 OWLS
  { star: [1770, 690], keys: [0, 1, 2] }, // 298 THE BRIDGE HAS TEETH
  { star: [1630, 750], keys: [0, 1, 3] }, // 299 WINTER COATS
  { star: [1210, 870], keys: [1, 3, 6] }, // 300 UNDER THE LIBRARY
  { star: [2130, 930], keys: [0, 3, 6] }, // 301 THE MILLER IS NOT HIMSELF
  { star: [1430, 330], keys: [0, 1, 3] }, // 302 NEST
  { star: [1930, 910], keys: [0, 1, 3] }, // 303 CLOUD SHEEP
  { star: [1630, 750], keys: [0, 3, 4, 6] }, // 304 A FRIEND IN EVERY PORT
  {
    star: [1470, 570],
    keys: [0, 1, 2],
    add: [
      ['ninja', 1530, 606],
      ['thrower', 1190, 966],
    ],
  }, // 305 THE SAME TREE, TWICE
  { star: [1030, 510], keys: [1, 3, 4] }, // 306 THE CLOCK DISAGREES
  { star: [2510, 810], keys: [0, 1, 3] }, // 307 ALL FOUR SEASONS
  { star: [2050, 770], keys: [0, 1, 3] }, // 308 NOT IN MY WOODS
  { star: [2010, 770], keys: [0, 1, 5] }, // 309 DRAGON ROAD
  {
    star: [770, 490],
    keys: [0, 1, 2],
    add: [
      ['ninja', 2210, 966],
      ['thrower', 830, 486],
      ['ninja', 570, 586],
    ],
  }, // 310 OLDEST LIVING THING
];
