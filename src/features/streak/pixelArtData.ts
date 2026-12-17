export const PIXEL_ART_SIZE = 32;
export const PIXEL_ART_REGION_COUNT = 30;

export const PALETTE_PRESET_IDS = [
  'original',
  'pastel',
  'sunset',
  'mint',
  'mono_pink',
] as const;

export type PalettePresetId = (typeof PALETTE_PRESET_IDS)[number];

export interface PalettePresetMeta {
  id: PalettePresetId;
  label: string;
}

export const PALETTE_PRESET_META: Record<PalettePresetId, PalettePresetMeta> = {
  original: { id: 'original', label: 'Original' },
  pastel: { id: 'pastel', label: 'Pastel' },
  sunset: { id: 'sunset', label: 'Sunset' },
  mint: { id: 'mint', label: 'Mint' },
  mono_pink: { id: 'mono_pink', label: 'Mono Pink' },
};

export type PaletteColorMap = Record<1 | 2 | 3 | 4 | 5 | 6, string>;

export interface PixelArtDefinition {
  id: string;
  name: string;
  subtitle: string;
  grid: number[][];
  palettes: Record<PalettePresetId, PaletteColorMap>;
}

/**
 * Legend for 32x32 hand-authored pixel art grids:
 * '.' -> 0 (transparent background)
 * '#' -> 1 (dark ink outline / eyes / mouth)
 * 'B' -> 2 (primary body / coat color)
 * 'S' -> 3 (secondary coat / belly / inner ear / shading)
 * 'C' -> 4 (rosy cheek blush / warm nose)
 * 'W' -> 5 (crisp white / eye shine / fluff)
 * 'A' -> 6 (cute prop / collar / leaf / visor / scarf)
 */
const CHAR_LEGEND: Record<string, number> = {
  '.': 0,
  '#': 1,
  B: 2,
  S: 3,
  C: 4,
  W: 5,
  A: 6,
};

function parsePixelGrid(rows: string[]): number[][] {
  if (rows.length !== PIXEL_ART_SIZE) {
    throw new Error(`Expected ${PIXEL_ART_SIZE} rows, got ${rows.length}`);
  }
  return rows.map((row, rIdx) => {
    if (row.length !== PIXEL_ART_SIZE) {
      throw new Error(`Row ${rIdx} expected length ${PIXEL_ART_SIZE}, got ${row.length}`);
    }
    const parsed: number[] = [];
    for (let c = 0; c < PIXEL_ART_SIZE; c += 1) {
      const ch = row[c];
      const val = CHAR_LEGEND[ch];
      if (val === undefined) {
        throw new Error(`Unknown pixel char "${ch}" at (${rIdx}, ${c})`);
      }
      parsed.push(val);
    }
    return parsed;
  });
}

function makePalettes(original: PaletteColorMap): Record<PalettePresetId, PaletteColorMap> {
  return {
    original,
    pastel: {
      1: '#3A3248',
      2: '#F6D6E8',
      3: '#E5DCFA',
      4: '#FF9EBB',
      5: '#FFFDF9',
      6: '#B8E8D4',
    },
    sunset: {
      1: '#2E1F27',
      2: '#FF9E7D',
      3: '#FFD39A',
      4: '#F25F7C',
      5: '#FFF6EB',
      6: '#A76CE2',
    },
    mint: {
      1: '#16342A',
      2: '#8CE0B8',
      3: '#C8F4DF',
      4: '#FF9EAA',
      5: '#F7FFF9',
      6: '#52B788',
    },
    mono_pink: {
      1: '#4A182D',
      2: '#F48FB1',
      3: '#FBCFE8',
      4: '#E04E82',
      5: '#FFF5F8',
      6: '#C9386B',
    },
  };
}

// 1. Cozy Cat
const CAT_GRID = parsePixelGrid([
  '................................',
  '................................',
  '......###..............###......',
  '.....#BBB#............#BBB#.....',
  '.....#BCCB#..........#BCCB#.....',
  '....#BCCCCB##########BCCCCB#....',
  '....#BBBBBBBBBBBBBBBBBBBBBB#....',
  '...#BBBBBBBBBBBBBBBBBBBBBBBB#...',
  '...#BBSSSBBBBBBBBBBBBBBSSSBB#...',
  '...#BBBBBBBBBBBBBBBBBBBBBBBB#...',
  '..#BBBB###BBBBBBBBBBBB###BBBB#..',
  '..#BBBB#W#BBBBBBBBBBBB#W#BBBB#..',
  '..#BBBB###BBBB####BBBB###BBBB#..',
  '..#BBCCBBBBBBB#CC#BBBBBBBCCBB#..',
  '..#BBCCBBBBBBBB##BBBBBBBBCCBB#..',
  '...#BBBBBBBB#BBBBBB#BBBBBBBB#...',
  '...#BBBBBBBBB######BBBBBBBBB#...',
  '....#BBBBBBBBBBBBBBBBBBBBBB#....',
  '.....###AAAAAAAAAAAAAAAA###.....',
  '......#BBBBBBBBAAABBBBBBB#......',
  '.....#BBBBBBBBAAAAABBBBBBB#.....',
  '.....#BBBBWWWWWWWWWWWWBBBB#.....',
  '....#BBBBWWWWWWWWWWWWWWBBBB#....',
  '....#BBBBWWWWWWWWWWWWWWBBBB#....',
  '....#BBBBWWWWWWWWWWWWWWBBBB#....',
  '....#BBBBWWWWWWWWWWWWWWBBBB#..##',
  '.....#BBBWWWWWWWWWWWWWWBBB#.#BB#',
  '.....#BBBBWWWWWWWWWWWWBBBB##BBB#',
  '......#BBB###BBBBBB###BBBBBBBB#.',
  '......#WWW#.#BBBBBB#.#WWWW###...',
  '.......###...######...####......',
  '................................',
]);

// 2. Happy Shiba Inu
const SHIBA_GRID = parsePixelGrid([
  '................................',
  '................................',
  '.....###..............###.......',
  '....#BBB#............#BBB#......',
  '....#BCCB#..........#BCCB#......',
  '...#BBCCBB##########BBCCBB#.....',
  '...#BBBBBBBBBBBBBBBBBBBBBB#.....',
  '..#BBBBBBBBBBBBBBBBBBBBBBBB#....',
  '..#BBBBBBWWWWWWWWWWWWBBBBBB#....',
  '..#BBBBWWWWWWWWWWWWWWWWBBBB#....',
  '..#BBBWWWW###WWWWWW###WWWWW#....',
  '..#BBBWWWW#W#WWWWWW#W#WWWWW#....',
  '..#BBBWWWW###WWWWWW###WWWWW#....',
  '..#BBBWWCCWWWW####WWWWCCWWW#....',
  '..#BBBBWWCWWWW####WWWWCWWWW#....',
  '...#BBBWWWWWW#WWWW#WWWWWWW#.....',
  '...#BBBBWWWWWW####WWWWWWWW#.....',
  '....#BBBBWWWWWWWWWWWWWWWW#......',
  '.....###AAAAAAAAAAAAAA###.......',
  '......#BBBBBBBAAABBBBBBB#.......',
  '.....#BBBBBBWWWWWWBBBBBBB#......',
  '.....#BBBBWWWWWWWWWWBBBBBB#.....',
  '....#BBBBWWWWWWWWWWWWBBBBBB#....',
  '....#BBBBWWWWWWWWWWWWBBBBBB#.###',
  '....#BBBBWWWWWWWWWWWWBBBBBB##BB#',
  '....#BBBBWWWWWWWWWWWWBBBBBBBWWB#',
  '.....#BBBWWWWWWWWWWWWBBBBBBBWW#.',
  '.....#BBBBWWWWWWWWWWBBBBBBBBB#..',
  '......#WWW###BBBB###WWWWW###....',
  '......#WWW#.#BBBB#.#WWWWW#......',
  '.......###...####...#####.......',
  '................................',
]);

// 3. Strawberry Bunny
const BUNNY_GRID = parsePixelGrid([
  '.......####..........####.......',
  '......#WWWW#........#WWWW#......',
  '......#WCCW#........#WCCW#......',
  '.....#WWCCWW#......#WWCCWW#.....',
  '.....#WWCCWW#......#WWCCWW#.....',
  '.....#WWCCWW#......#WWCCWW#.....',
  '.....#WWCCWW#......#WWCCWW#.....',
  '.....#WWCCWW########WWCCWW#.....',
  '....#WWWWWWWWWWWWWWWWWWWWWW#....',
  '...#WWWWWWWWWWWWWWWWWWWWWWWW#...',
  '...#WWWWWWWWWWWWWWWWWWWWWWWW#...',
  '..#WWWW###WWWWWWWWWWWW###WWWW#..',
  '..#WWWW#W#WWWWWWWWWWWW#W#WWWW#..',
  '..#WWWW###WWWW####WWWW###WWWW#..',
  '..#WWCCWWWWWWW#CC#WWWWWWWCCWW#..',
  '..#WWCCWWWWWWWW##WWWWWWWWCCWW#..',
  '...#WWWWWWWW#WWWWWW#WWWWWWWW#...',
  '...#WWWWWWWWW######WWWWWWWWW#...',
  '....#WWWWWWWWWWWWWWWWWWWWWW#....',
  '.....###AAAAAAAAAAAAAAAA###.....',
  '......#WWWWWWWWAAAWWWWWWW#......',
  '.....#WWWWWWCCCCCCCCWWWWWW#.....',
  '....#WWWWWWCCCCCCCCCCWWWWWW#....',
  '....#WWWWWWCCCCCCCCCCWWWWWW#....',
  '....#WWWWWWCCCCCCCCCCWWWWWW#....',
  '....#WWWWWWCCCCCCCCCCWWWWWW#....',
  '.....#WWWWWWCCCCCCCCWWWWWW#.....',
  '.....#WWWWWWWWWWWWWWWWWWWW#.....',
  '......#WWW###WWWWWW###WWW#......',
  '......#WWW#.#WWWWWW#.#WWW#......',
  '.......###...######...###.......',
  '................................',
]);

// 4. Honey Bear
const BEAR_GRID = parsePixelGrid([
  '................................',
  '....#####............#####......',
  '...#BBBBB#..........#BBBBB#.....',
  '..#BBSSBBB##########BBBSSBB#....',
  '..#BBSSBBBBBBBBBBBBBBBBSSBB#....',
  '..#BBBBBBBBBBBBBBBBBBBBBBBB#....',
  '...#BBBBBBBBBBBBBBBBBBBBBB#.....',
  '..#BBBBBBBBBBBBBBBBBBBBBBBB#....',
  '..#BBBBBBBBBBBBBBBBBBBBBBBB#....',
  '.#BBBB###BBBBBBBBBBBB###BBBB#...',
  '.#BBBB#W#BBBBBBBBBBBB#W#BBBB#...',
  '.#BBBB###BBBSSSSSSBBB###BBBB#...',
  '.#BBCCBBBBSSSSSSSSSSBBBBCCBB#...',
  '.#BBCCBBBBSSS####SSSBBBBCCBB#...',
  '.#BBBBBBBBSSS####SSSBBBBBBBB#...',
  '..#BBBBBBBSSSS##SSSSBBBBBBB#....',
  '..#BBBBBBBSS######SSBBBBBBB#....',
  '...#BBBBBBBSSSSSSSSBBBBBBB#.....',
  '....#####BBBBBBBBBBBB#####......',
  '.....#BBBBBBBBAAABBBBBBB#.......',
  '....#BBBBBBBAAAAAAABBBBBB#......',
  '....#BBBBBBAAAAAAAAABBBBB#......',
  '...#BBBBBBBAAWWWWWAABBBBBB#.....',
  '...#BBBBBBBAAWWWWWAABBBBBB#.....',
  '...#BBBBBBBAAAAAAAAABBBBBB#.....',
  '...#BBBBBBBBAAAAAAAABBBBBB#.....',
  '....#BBBBBBBBBBBBBBBBBBBB#......',
  '....#BBBBBBBBBBBBBBBBBBBB#......',
  '.....#BBB###BBBBBB###BBB#.......',
  '.....#SSS#.#BBBBBB#.#SSS#.......',
  '......###...######...###........',
  '................................',
]);

// 5. Bamboo Panda
const PANDA_GRID = parsePixelGrid([
  '................................',
  '....#####............#####......',
  '...#######..........#######.....',
  '..########WWWWWWWWWW########....',
  '..#######WWWWWWWWWWWW#######....',
  '...#####WWWWWWWWWWWWWW#####.....',
  '...#WWWWWWWWWWWWWWWWWWWWWW#.....',
  '..#WWWWWWWWWWWWWWWWWWWWWWWW#....',
  '..#WWW####WWWWWWWWWW####WWW#....',
  '.#WWW######WWWWWWWW######WWW#...',
  '.#WWW###W##WWWWWWWW###W##WWW#...',
  '.#WWW######WWWWWWWW######WWW#...',
  '.#WWCC####WWWW##WWWW####CCWW#...',
  '.#WWCCWWWWWWWW##WWWWWWWWCCWW#...',
  '..#WWWWWWWW#WWWWWW#WWWWWWWW#....',
  '..#WWWWWWWWW######WWWWWWWWW#....',
  '...#WWWWWWWWWWWWWWWWWWWWWW#.....',
  '....#####AAAAAAAAAAAA#####......',
  '.....###############AA#####.....',
  '....#########WWWWWWWAAA#####....',
  '....######WWWWWWWWWWWAA#####....',
  '...######WWWWWWWWWWWWWWA#####...',
  '...######WWWWWWWWWWWWWWW#####...',
  '...######WWWWWWWWWWWWWWW#####...',
  '....#####WWWWWWWWWWWWWWW####....',
  '....#####WWWWWWWWWWWWWWW####....',
  '.....#######################....',
  '.....######WWWWWWWWWW#######....',
  '......#####..........######.....',
  '......#####..........######.....',
  '.......###............####......',
  '................................',
]);

// 6. Woodland Fox
const FOX_GRID = parsePixelGrid([
  '................................',
  '...###................###.......',
  '..#BBB#..............#BBB#......',
  '..#BCCB#............#BCCB#......',
  '.#BBCCBB############BBCCBB#.....',
  '.#BBBBBBBBBBBBBBBBBBBBBBBB#.....',
  '.#BBBBBBBBBBBBBBBBBBBBBBBB#.....',
  '..#BBBBBBBBBBBBBBBBBBBBBB#......',
  '..#BBBBBBBBBBBBBBBBBBBBBB#......',
  '..#BBB###BBBBBBBBBB###BBB#......',
  '..#BBB#W#BBBBBBBBBB#W#BBB#......',
  '..#BBB###BBBBBBBBBB###BBB#......',
  '..#BWWWWWWWWBBBBBBWWWWWWWB#.....',
  '..#WWWWWWWWW######WWWWWWWW#.....',
  '...#WWWWWWWW######WWWWWWW#......',
  '...#WWWWWWWWW####WWWWWWWW#......',
  '....#WWWWWWWWWWWWWWWWWWW#.......',
  '.....####BBBBBBBBBBB####........',
  '......#BBBBWWWWWWWWBBBB#........',
  '.....#BBBBWWWWWWWWWWBBBB#.......',
  '.....#BBBBWWWWWWWWWWBBBB#..####.',
  '....#BBBBWWWWWWWWWWWWBBBB##BBBB#',
  '....#BBBBWWWWWWWWWWWWBBBB#BBWWB#',
  '....#BBBBWWWWWWWWWWWWBBBBBBWWWW#',
  '....#BBBBWWWWWWWWWWWWBBBBBBWWWW#',
  '.....#BBBBWWWWWWWWWWBBBBBBBWWW#.',
  '.....#BBBBWWWWWWWWWWBBBBBBBB##..',
  '......#BBB###BBBB###BBBBBBB#....',
  '......#####.#BBBB#.########.....',
  '......#####..####..######.......',
  '.......###..........####........',
  '................................',
]);

// 7. Lily Frog
const FROG_GRID = parsePixelGrid([
  '................................',
  '................................',
  '............######..............',
  '...........#AAAAAA#.............',
  '.....#####.########.#####.......',
  '....#BBBBB##########BBBBB#......',
  '...#BBWWWW#BBBBBBBB#WWWWBB#.....',
  '...#BBW##W#BBBBBBBB#W##WBB#.....',
  '...#BBW##W#BBBBBBBB#W##WBB#.....',
  '...#BBWWWWBBBBBBBBBBWWWWBB#.....',
  '..#BBBBBBBBBBBBBBBBBBBBBBBB#....',
  '..#BBBBBBBBBBBBBBBBBBBBBBBB#....',
  '..#BBCCBBBBBBBBBBBBBBBBCCBB#....',
  '..#BBCCBB#BBBBBBBBBB#BBCCBB#....',
  '..#BBBBBBB##########BBBBBBB#....',
  '...#BBBBBBBBBBBBBBBBBBBBBB#.....',
  '....#BBBBBBBBBBBBBBBBBBBB#......',
  '.....####BBBBBBBBBBBB####.......',
  '.....#BBBBSSSSSSSSSSBBBB#.......',
  '....#BBBBSSSSSSSSSSSSBBBB#......',
  '....#BBBBSSSSSSSSSSSSBBBB#......',
  '...#BBBBSSSSSSSSSSSSSSBBBB#.....',
  '...#BBBBSSSSSSSSSSSSSSBBBB#.....',
  '...#BBBBSSSSSSSSSSSSSSBBBB#.....',
  '....#BBBBSSSSSSSSSSSSBBBB#......',
  '....#BBBBSSSSSSSSSSSSBBBB#......',
  '.....#BBBBBBBBBBBBBBBBBB#.......',
  '.....#BBBB###BBBB###BBBB#.......',
  '....#BBBBB#.#BBBB#.#BBBBB#......',
  '....######...####...######......',
  '................................',
  '................................',
]);

// 8. Cozy Penguin
const PENGUIN_GRID = parsePixelGrid([
  '................................',
  '............########............',
  '.........###BBBBBBBB###.........',
  '.......##BBBBBBBBBBBBBB##.......',
  '......#BBBBBBBBBBBBBBBBBB#......',
  '.....#BBBBBBBBBBBBBBBBBBBB#.....',
  '.....#BBBBBBBBBBBBBBBBBBBB#.....',
  '....#BBBBWWWWWWWWWWWWWWBBBB#....',
  '....#BBBWWWWWWWWWWWWWWWWBBB#....',
  '....#BBBWW###WWWWWW###WWBBB#....',
  '....#BBBWW#W#WWWWWW#W#WWBBB#....',
  '....#BBBWW###WWWWWW###WWBBB#....',
  '....#BBCCWWWWCCCCCCWWWWCCBB#....',
  '....#BBCCWWWWWCCCCWWWWWCCBB#....',
  '.....#BBBWWWWWWWWWWWWWWBBB#.....',
  '.....###AAAAAAAAAAAAAAAA###.....',
  '.....#AAAAAAAAAAAAAAAAAAAA#.....',
  '....#BBBBAAAAAAAAAAAAAAABBB#....',
  '....#BBBBWWWWWWWWWWAAAAABBB#....',
  '...#BBBBWWWWWWWWWWWWAAABBBBB#...',
  '...#BBBBWWWWWWWWWWWWAAABBBBB#...',
  '...#BBBBWWWWWWWWWWWWWWBBBBBB#...',
  '...#BBBBWWWWWWWWWWWWWWBBBBBB#...',
  '...#BBBBWWWWWWWWWWWWWWBBBBBB#...',
  '....#BBBWWWWWWWWWWWWWWBBBBB#....',
  '....#BBBBWWWWWWWWWWWWBBBBBB#....',
  '.....#BBBBWWWWWWWWWWBBBBBB#.....',
  '......#BBBBBBBBBBBBBBBBBB#......',
  '......#CCCC#........#CCCC#......',
  '.....#CCCCCC#......#CCCCCC#.....',
  '......######........######......',
  '................................',
]);

// 9. Bubble Axolotl
const AXOLOTL_GRID = parsePixelGrid([
  '................................',
  '................................',
  '..###......................###..',
  '.#AAA#....############....#AAA#.',
  '..#AAA#..#BBBBBBBBBBBB#..#AAA#..',
  '.###AA#.#BBBBBBBBBBBBBB#.#AA###.',
  '#AAAA#.#BBBBBBBBBBBBBBBB#.#AAAA#',
  '.##AA#.#BBBBBBBBBBBBBBBB#.#AA##.',
  '.###A#.#BBB###BBBB###BBB#.#A###.',
  '#AAAA#.#BBB#W#BBBB#W#BBB#.#AAAA#',
  '.###A#.#BBB###BBBB###BBB#.#A###.',
  '..###..#BBCCBBBBBBBBCCBB#..###..',
  '.......#BBCCBB####BBCCBB#.......',
  '.......#BBBBBBBBBBBBBBBB#.......',
  '........#BBBBBBBBBBBBBB#........',
  '.........####BBBBBB####.........',
  '........#BBBBSSSSSSBBBB#........',
  '.......#BBBBSSSSSSSSBBBB#.......',
  '......#BBBBSSSSSSSSSSBBBB#......',
  '......#BBBBSSSSSSSSSSBBBB#......',
  '......#BBBBSSSSSSSSSSBBBB#..###.',
  '.......#BBBSSSSSSSSSSBBB#..#AAA#',
  '.......#BBBBSSSSSSSSBBBB#.#BBBA#',
  '........#BBBBBBBBBBBBBB##BBBAA#.',
  '........#BBB###BB###BBBBBBBB##..',
  '........#BBB#.#BB#.#BBBB###.....',
  '.........###...##...####........',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
]);

// 10. Little Astronaut
const ASTRONAUT_GRID = parsePixelGrid([
  '................................',
  '............########............',
  '.........###WWWWWWWW###.........',
  '.......##WWWWWWWWWWWWWW##.......',
  '......#WWWWWWWWWWWWWWWWWW#......',
  '.....#WWWW############WWWW#.....',
  '....#WWW##AAAAAAAAAAAA##WWW#....',
  '....#WW#AAAAAAAAAAAAAAAA#WW#....',
  '...#WW#AAAAWWAAAAAAAAAA#WW#.....',
  '...#WW#AAAWWW###AA###AA#WW#.....',
  '...#WW#AAAAAA#W#AA#W#AA#WW#.....',
  '...#WW#AAAAAA###AA###AA#WW#.....',
  '...#WW#AAAACCAAAAAAACCAA#WW#....',
  '....#WW#AAAAAAAAAAAAAAAA#WW#....',
  '....#WWW##AAAAAAAAAAAA##WWW#....',
  '.....#WWWW############WWWW#.....',
  '......#WWWWWWWWWWWWWWWWWW#......',
  '.......###BBBBBBBBBBBB###.......',
  '......#WWWWWWWWWWWWWWWWWW#......',
  '.....#WWWWWWWSSSSSSWWWWWWW#.....',
  '....#WWWWWWWSSCCCCSSWWWWWWW#....',
  '....#WWWWWWWSSSSSSSSWWWWWWW#....',
  '....#WWWWWWWWSSSSSSWWWWWWWW#....',
  '....#WWWWWWWWWWWWWWWWWWWWWW#....',
  '.....#WWWWWBBBBBBBBBBWWWWW#.....',
  '.....#WWWWWWWWWWWWWWWWWWWW#.....',
  '......#WWWWWWWWWWWWWWWWWW#......',
  '......#WWWW###WWWW###WWWW#......',
  '......#BBBB#.#WWWW#.#BBBB#......',
  '......#BBBB#.#WWWW#.#BBBB#......',
  '.......####...####...####.......',
  '................................',
]);

export const PIXEL_ART_CATALOG: PixelArtDefinition[] = [
  {
    id: 'cat',
    name: 'Matcha Kitten',
    subtitle: 'Cozy study companion',
    grid: CAT_GRID,
    palettes: makePalettes({
      1: '#231F20',
      2: '#F6C28B',
      3: '#E09F63',
      4: '#FF8FA3',
      5: '#FFFDF8',
      6: '#4CA67B',
    }),
  },
  {
    id: 'shiba',
    name: 'Sunny Shiba',
    subtitle: 'Loyal focus pup',
    grid: SHIBA_GRID,
    palettes: makePalettes({
      1: '#2A1D17',
      2: '#E59A54',
      3: '#C97B3A',
      4: '#FF8FA3',
      5: '#FFF9F0',
      6: '#E6495C',
    }),
  },
  {
    id: 'bunny',
    name: 'Berry Bunny',
    subtitle: 'Soft desk hopper',
    grid: BUNNY_GRID,
    palettes: makePalettes({
      1: '#3B232D',
      2: '#F9D8E6',
      3: '#E5B4C9',
      4: '#F78DA7',
      5: '#FFF9FB',
      6: '#65B891',
    }),
  },
  {
    id: 'bear',
    name: 'Honey Bear',
    subtitle: 'Warm study cub',
    grid: BEAR_GRID,
    palettes: makePalettes({
      1: '#2C1B14',
      2: '#B57B52',
      3: '#E4B88F',
      4: '#F28B82',
      5: '#FFF6E8',
      6: '#F4B942',
    }),
  },
  {
    id: 'panda',
    name: 'Bamboo Panda',
    subtitle: 'Zen focus buddy',
    grid: PANDA_GRID,
    palettes: makePalettes({
      1: '#1E2421',
      2: '#3B423E',
      3: '#D8E3DC',
      4: '#FF9EAA',
      5: '#FFFFFF',
      6: '#4CA67B',
    }),
  },
  {
    id: 'fox',
    name: 'Maple Fox',
    subtitle: 'Curious note explorer',
    grid: FOX_GRID,
    palettes: makePalettes({
      1: '#291A16',
      2: '#E8733C',
      3: '#C95728',
      4: '#FF9EAA',
      5: '#FFFBF5',
      6: '#5CA67B',
    }),
  },
  {
    id: 'frog',
    name: 'Lily Frog',
    subtitle: 'Cheerful pond pal',
    grid: FROG_GRID,
    palettes: makePalettes({
      1: '#1A2E1F',
      2: '#75C98B',
      3: '#D4F5C9',
      4: '#FF9AA2',
      5: '#FFFFFF',
      6: '#4CA67B',
    }),
  },
  {
    id: 'penguin',
    name: 'Scarf Penguin',
    subtitle: 'Chill library friend',
    grid: PENGUIN_GRID,
    palettes: makePalettes({
      1: '#1A2130',
      2: '#4B638C',
      3: '#8CA3C7',
      4: '#FFA63B',
      5: '#F7FAFF',
      6: '#E25D7B',
    }),
  },
  {
    id: 'axolotl',
    name: 'Bubble Axolotl',
    subtitle: 'Playful water sprite',
    grid: AXOLOTL_GRID,
    palettes: makePalettes({
      1: '#3D1B2A',
      2: '#FDB5CC',
      3: '#FFE0EB',
      4: '#F77CA4',
      5: '#FFFFFF',
      6: '#E84A7F',
    }),
  },
  {
    id: 'astronaut',
    name: 'Star Astronaut',
    subtitle: 'Deep-work voyager',
    grid: ASTRONAUT_GRID,
    palettes: makePalettes({
      1: '#1E2436',
      2: '#7B93F5',
      3: '#C4D1FF',
      4: '#FF96A8',
      5: '#F8FAFF',
      6: '#28365E',
    }),
  },
];

export function getPixelArtById(artId: string): PixelArtDefinition {
  return PIXEL_ART_CATALOG.find((a) => a.id === artId) ?? PIXEL_ART_CATALOG[0];
}

export function getArtPaletteColors(
  artId: string,
  paletteId: string,
): PaletteColorMap {
  const art = getPixelArtById(artId);
  const validPreset = (PALETTE_PRESET_IDS as readonly string[]).includes(paletteId)
    ? (paletteId as PalettePresetId)
    : 'original';
  return art.palettes[validPreset];
}
