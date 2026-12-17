import {
  getPixelArtById,
  PIXEL_ART_CATALOG,
  PIXEL_ART_REGION_COUNT,
  PIXEL_ART_SIZE,
} from './pixelArtData.ts';

export interface ArtRegionMap {
  artId: string;
  /** 32x32 matrix of region IDs (0..29) for foreground pixels, or -1 for transparent background. */
  regionGrid: number[][];
  /** Pixel count per region ID (length 30). */
  regionCounts: number[];
  totalForegroundPixels: number;
}

const DIRS: ReadonlyArray<[number, number]> = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

function keyOf(r: number, c: number): number {
  return r * PIXEL_ART_SIZE + c;
}

function unkey(k: number): [number, number] {
  return [Math.floor(k / PIXEL_ART_SIZE), k % PIXEL_ART_SIZE];
}

function findConnectedComponents(grid: number[][]): number[][] {
  const visited = new Set<number>();
  const components: number[][] = [];

  for (let r = 0; r < PIXEL_ART_SIZE; r += 1) {
    for (let c = 0; c < PIXEL_ART_SIZE; c += 1) {
      if (grid[r][c] === 0) continue;
      const start = keyOf(r, c);
      if (visited.has(start)) continue;

      const comp: number[] = [];
      const queue: number[] = [start];
      visited.add(start);
      let head = 0;
      while (head < queue.length) {
        const cur = queue[head++];
        comp.push(cur);
        const [cr, cc] = unkey(cur);
        for (const [dr, dc] of DIRS) {
          const nr = cr + dr;
          const nc = cc + dc;
          if (nr < 0 || nr >= PIXEL_ART_SIZE || nc < 0 || nc >= PIXEL_ART_SIZE) continue;
          if (grid[nr][nc] === 0) continue;
          const nk = keyOf(nr, nc);
          if (!visited.has(nk)) {
            visited.add(nk);
            queue.push(nk);
          }
        }
      }
      components.push(comp);
    }
  }
  return components;
}

function isRegionContiguousAfterRemoval(
  regionPixels: Set<number>,
  candidateRemove: number,
): boolean {
  if (regionPixels.size <= 2) return regionPixels.size === 2;
  let start = -1;
  for (const px of regionPixels) {
    if (px !== candidateRemove) {
      start = px;
      break;
    }
  }
  if (start === -1) return false;

  const seen = new Set<number>([start]);
  const queue = [start];
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    const [cr, cc] = unkey(cur);
    for (const [dr, dc] of DIRS) {
      const nr = cr + dr;
      const nc = cc + dc;
      if (nr < 0 || nr >= PIXEL_ART_SIZE || nc < 0 || nc >= PIXEL_ART_SIZE) continue;
      const nk = keyOf(nr, nc);
      if (nk === candidateRemove) continue;
      if (regionPixels.has(nk) && !seen.has(nk)) {
        seen.add(nk);
        queue.push(nk);
      }
    }
  }
  return seen.size === regionPixels.size - 1;
}

function allocateRegionQuotas(components: number[][], totalRegions: number): number[] {
  const totalPixels = components.reduce((acc, c) => acc + c.length, 0);
  if (components.length === 1) return [totalRegions];

  const quotas = components.map((c) =>
    Math.max(1, Math.round((c.length / totalPixels) * totalRegions)),
  );
  let sum = quotas.reduce((a, b) => a + b, 0);
  while (sum > totalRegions) {
    let maxIdx = 0;
    for (let i = 1; i < quotas.length; i += 1) {
      if (quotas[i] > quotas[maxIdx]) maxIdx = i;
    }
    if (quotas[maxIdx] <= 1) break;
    quotas[maxIdx] -= 1;
    sum -= 1;
  }
  while (sum < totalRegions) {
    let bestIdx = 0;
    let bestRatio = -1;
    for (let i = 0; i < components.length; i += 1) {
      const ratio = components[i].length / quotas[i];
      if (ratio > bestRatio) {
        bestRatio = ratio;
        bestIdx = i;
      }
    }
    quotas[bestIdx] += 1;
    sum += 1;
  }
  return quotas;
}

/**
 * Splits any 32x32 pixel art grid into `regionCount` (default 30) organic,
 * 4-connected contiguous regions with roughly equal pixel counts.
 */
export function partitionArtIntoRegions(
  artId: string,
  grid: number[][],
  regionCount = PIXEL_ART_REGION_COUNT,
): ArtRegionMap {
  const regionGrid: number[][] = Array.from({ length: PIXEL_ART_SIZE }, () =>
    Array.from({ length: PIXEL_ART_SIZE }, () => -1),
  );

  const components = findConnectedComponents(grid);
  const totalForegroundPixels = components.reduce((acc, c) => acc + c.length, 0);
  const quotas = allocateRegionQuotas(components, regionCount);

  let nextRegionId = 0;
  const regionPixels: Array<Set<number>> = Array.from(
    { length: regionCount },
    () => new Set<number>(),
  );

  for (let compIdx = 0; compIdx < components.length; compIdx += 1) {
    const comp = components[compIdx];
    const k = quotas[compIdx];
    const compSet = new Set(comp);

    // 1. Farthest-point seeding for organic spatial spread
    const seeds: number[] = [];
    // Deterministic center-most pixel as first seed
    let avgR = 0;
    let avgC = 0;
    for (const px of comp) {
      const [r, c] = unkey(px);
      avgR += r;
      avgC += c;
    }
    avgR /= comp.length;
    avgC /= comp.length;

    let firstSeed = comp[0];
    let bestCenterDist = Infinity;
    for (const px of comp) {
      const [r, c] = unkey(px);
      const d = (r - avgR) ** 2 + (c - avgC) ** 2;
      if (d < bestCenterDist) {
        bestCenterDist = d;
        firstSeed = px;
      }
    }
    seeds.push(firstSeed);

    const minDist = new Map<number, number>();
    for (const px of comp) {
      const [r, c] = unkey(px);
      const [sr, sc] = unkey(firstSeed);
      minDist.set(px, (r - sr) ** 2 + (c - sc) ** 2);
    }

    while (seeds.length < k && seeds.length < comp.length) {
      let farPx = comp[0];
      let maxD = -1;
      for (const px of comp) {
        const d = minDist.get(px) ?? 0;
        if (d > maxD) {
          maxD = d;
          farPx = px;
        }
      }
      seeds.push(farPx);
      const [fr, fc] = unkey(farPx);
      for (const px of comp) {
        const [r, c] = unkey(px);
        const d = (r - fr) ** 2 + (c - fc) ** 2;
        if (d < (minDist.get(px) ?? Infinity)) {
          minDist.set(px, d);
        }
      }
    }

    // 2. Balanced multi-source BFS region growth
    const localRegionIds: number[] = [];
    const frontiers = new Map<number, number[]>();
    const assigned = new Set<number>();

    for (const seed of seeds) {
      const rid = nextRegionId++;
      localRegionIds.push(rid);
      const [sr, sc] = unkey(seed);
      regionGrid[sr][sc] = rid;
      regionPixels[rid].add(seed);
      assigned.add(seed);

      const nbrs: number[] = [];
      for (const [dr, dc] of DIRS) {
        const nr = sr + dr;
        const nc = sc + dc;
        if (nr < 0 || nr >= PIXEL_ART_SIZE || nc < 0 || nc >= PIXEL_ART_SIZE) continue;
        const nk = keyOf(nr, nc);
        if (compSet.has(nk) && !assigned.has(nk)) {
          nbrs.push(nk);
        }
      }
      frontiers.set(rid, nbrs);
    }

    while (assigned.size < comp.length) {
      // Pick smallest region that has an unclaimed 4-neighbor
      let chosenRid = -1;
      let smallestSize = Infinity;
      let chosenPx = -1;

      // Sort region order by size ascending
      const sortedRids = [...localRegionIds].sort(
        (a, b) => regionPixels[a].size - regionPixels[b].size,
      );

      for (const rid of sortedRids) {
        const queue = frontiers.get(rid) ?? [];
        while (queue.length > 0 && assigned.has(queue[0])) {
          queue.shift();
        }
        if (queue.length > 0 && regionPixels[rid].size < smallestSize) {
          smallestSize = regionPixels[rid].size;
          chosenRid = rid;
          chosenPx = queue[0];
          break;
        }
      }

      if (chosenRid === -1 || chosenPx === -1) {
        // Fallback: attach any remaining pixel adjacent to an already-assigned neighbor
        let bridged = false;
        for (const px of comp) {
          if (assigned.has(px)) continue;
          const [r, c] = unkey(px);
          for (const [dr, dc] of DIRS) {
            const nr = r + dr;
            const nc = c + dc;
            if (nr < 0 || nr >= PIXEL_ART_SIZE || nc < 0 || nc >= PIXEL_ART_SIZE) continue;
            const nrid = regionGrid[nr][nc];
            if (nrid !== -1) {
              regionGrid[r][c] = nrid;
              regionPixels[nrid].add(px);
              assigned.add(px);
              frontiers.get(nrid)?.push(px);
              bridged = true;
              break;
            }
          }
          if (bridged) break;
        }
        if (!bridged) break;
        continue;
      }

      const q = frontiers.get(chosenRid)!;
      q.shift();
      const [pr, pc] = unkey(chosenPx);
      regionGrid[pr][pc] = chosenRid;
      regionPixels[chosenRid].add(chosenPx);
      assigned.add(chosenPx);

      // Push new neighbors in organic order (preferring pixels with more same-region neighbors)
      const candidates: Array<{ px: number; adjCount: number }> = [];
      for (const [dr, dc] of DIRS) {
        const nr = pr + dr;
        const nc = pc + dc;
        if (nr < 0 || nr >= PIXEL_ART_SIZE || nc < 0 || nc >= PIXEL_ART_SIZE) continue;
        const nk = keyOf(nr, nc);
        if (!compSet.has(nk) || assigned.has(nk)) continue;
        let sameCount = 0;
        for (const [dr2, dc2] of DIRS) {
          const r2 = nr + dr2;
          const c2 = nc + dc2;
          if (r2 >= 0 && r2 < PIXEL_ART_SIZE && c2 >= 0 && c2 < PIXEL_ART_SIZE) {
            if (regionGrid[r2][c2] === chosenRid) sameCount += 1;
          }
        }
        candidates.push({ px: nk, adjCount: sameCount });
      }
      candidates.sort((a, b) => b.adjCount - a.adjCount);
      for (const cand of candidates) {
        q.push(cand.px);
      }
    }
  }

  // 3. Contiguity-preserving boundary rebalancing pass
  for (let pass = 0; pass < 80; pass += 1) {
    let transferred = false;
    // Find pairs of adjacent regions with size difference >= 3
    for (let rid = 0; rid < regionCount; rid += 1) {
      const sizeA = regionPixels[rid].size;
      if (sizeA <= 2) continue;

      let bestSwap: { px: number; toRid: number; gap: number } | null = null;
      for (const px of regionPixels[rid]) {
        const [r, c] = unkey(px);
        for (const [dr, dc] of DIRS) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr < 0 || nr >= PIXEL_ART_SIZE || nc < 0 || nc >= PIXEL_ART_SIZE) continue;
          const nrid = regionGrid[nr][nc];
          if (nrid === -1 || nrid === rid) continue;
          const gap = sizeA - regionPixels[nrid].size;
          if (gap >= 3 && (!bestSwap || gap > bestSwap.gap)) {
            if (isRegionContiguousAfterRemoval(regionPixels[rid], px)) {
              bestSwap = { px, toRid: nrid, gap };
            }
          }
        }
      }

      if (bestSwap) {
        const [pr, pc] = unkey(bestSwap.px);
        regionPixels[rid].delete(bestSwap.px);
        regionPixels[bestSwap.toRid].add(bestSwap.px);
        regionGrid[pr][pc] = bestSwap.toRid;
        transferred = true;
      }
    }
    if (!transferred) break;
  }

  return {
    artId,
    regionGrid,
    regionCounts: regionPixels.map((s) => s.size),
    totalForegroundPixels,
  };
}

const REGION_MAP_CACHE = new Map<string, ArtRegionMap>();

export function getArtRegionMap(artId: string): ArtRegionMap {
  const art = getPixelArtById(artId);
  const cached = REGION_MAP_CACHE.get(art.id);
  if (cached) return cached;
  const computed = partitionArtIntoRegions(art.id, art.grid, PIXEL_ART_REGION_COUNT);
  REGION_MAP_CACHE.set(art.id, computed);
  return computed;
}

export function getAllArtRegionMaps(): ArtRegionMap[] {
  return PIXEL_ART_CATALOG.map((art) => getArtRegionMap(art.id));
}

/** Deterministic Mulberry32 PRNG for reproducible per-board random unlock order. */
export function createSeededRng(seed: number): () => number {
  let a = (seed >>> 0) || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateUnlockOrder(
  seed: number,
  regionCount = PIXEL_ART_REGION_COUNT,
): number[] {
  const order = Array.from({ length: regionCount }, (_, i) => i);
  const rand = createSeededRng(seed);
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = order[i];
    order[i] = order[j];
    order[j] = tmp;
  }
  return order;
}

export function hexToGrayscaleHex(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#9CA3AF';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  // Perceptual luminance with gentle neutral tint for clean monochrome silhouettes
  const lum = Math.max(46, Math.min(238, Math.round(0.299 * r + 0.587 * g + 0.114 * b)));
  const h = lum.toString(16).padStart(2, '0');
  return `#${h}${h}${h}`;
}
