import { MEALS, type Meal } from "./meals";

/**
 * Layout of the day's foods on the 3D plate (no three: numbers only). The plate is a disc of
 * radius 1 on the x/z plane, centered on the origin; each meal has its own sector (in day order)
 * and each portion is a piece, up to 3 per item (beyond that, one bigger piece and "×N" in the HTML
 * legend). Everything is deterministic: the same day always gives the same plate, and changing one
 * meal doesn't move the others.
 */

export const PLATE = {
  /** Usable radius: pieces stay inside the rim ring. */
  usableRadius: 0.8,
  /** The wheel hub (number on top, in HTML): no pieces there when there is more than one meal. */
  hubRadius: 0.36,
  /** Footprint radius of a normal piece (scale 1). */
  pieceRadius: 0.16,
  /** How far two pieces may overlap (fraction of the sum of their radii). */
  maxOverlap: 0.25,
  /** Max pieces per item; beyond that, one bigger piece. */
  maxPiecesPerItem: 3,
  /** Scale of the single piece of an item with more than 3 portions. */
  bigScale: 1.3,
  /** Scale of the last piece when the portion is a half (0.5, 1.5, 2.5). */
  halfScale: 0.7,
} as const;

/** How much a sector's pieces shrink on each packing attempt, and how many attempts. */
const SHRINK = 0.85;
const MAX_ATTEMPTS = 10;
/** Candidate points over the whole disc (the spacing follows the piece size). */
const MAX_CANDIDATES = 1200;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

export interface PlateItem {
  id: string;
  meal: Meal;
  foodId: string;
  /** Portions (steps of 0.5). */
  count: number;
}

export interface PlatePiece {
  /** `<itemId>#<index>` (stable: the entry animation only runs on new pieces). */
  key: string;
  itemId: string;
  foodId: string;
  meal: Meal;
  x: number;
  z: number;
  /** Rotation around the vertical axis (radians, 0 to 2π). */
  rotation: number;
  /** Model scale (1 = normal piece). */
  scale: number;
  /** Footprint radius on the plate (scale already applied). */
  radius: number;
}

export interface PlateEntry {
  itemId: string;
  foodId: string;
  meal: Meal;
  count: number;
  /** Pieces on the plate (0 if the portion is invalid). */
  pieces: number;
  /** With more than 3 portions: the N in the legend's "×N"; otherwise null. */
  multiplier: number | null;
}

export interface PlateLayout {
  pieces: PlatePiece[];
  entries: PlateEntry[];
}

/** The piece scales for an item with `count` portions, and the legend multiplier. */
export function piecesFor(count: number): { scales: number[]; multiplier: number | null } {
  if (!Number.isFinite(count) || count <= 0) return { scales: [], multiplier: null };
  if (count > PLATE.maxPiecesPerItem) return { scales: [PLATE.bigScale], multiplier: count };
  const n = Math.ceil(count);
  const half = n !== count;
  return {
    scales: Array.from({ length: n }, (_, i) => (half && i === n - 1 ? PLATE.halfScale : 1)),
    multiplier: null,
  };
}

/** 32-bit FNV-1a: a stable number from a string. */
export function hashString(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** The plate's sectors: the day's meals in day order, plus any that only appear in the items. */
export function plateSectors(items: readonly PlateItem[], meals: readonly Meal[] = []): Meal[] {
  const used = new Set<Meal>([...meals, ...items.map((i) => i.meal)]);
  return MEALS.filter((m) => used.has(m));
}

interface Sector {
  start: number;
  span: number;
  anchorX: number;
  anchorZ: number;
}

function sectorAt(index: number, total: number): Sector {
  const span = (Math.PI * 2) / total;
  // The first meal starts at the top of the plate (the last one faces the camera)
  const start = -Math.PI / 2 + index * span;
  const mid = start + span / 2;
  const reach = total === 1 ? 0 : PLATE.usableRadius * 0.55;
  return { start, span, anchorX: Math.cos(mid) * reach, anchorZ: Math.sin(mid) * reach };
}

/** Distance from a point to a ray leaving the origin at angle `angle`. */
function distanceToRay(x: number, z: number, angle: number): number {
  const along = x * Math.cos(angle) + z * Math.sin(angle);
  if (along <= 0) return Math.hypot(x, z);
  return Math.abs(-x * Math.sin(angle) + z * Math.cos(angle));
}

/** The point's angle measured from the start of the sector (0 to 2π). */
function angleInSector(x: number, z: number, start: number): number {
  const full = Math.PI * 2;
  return (((Math.atan2(z, x) - start) % full) + full) % full;
}

/** Whether a piece of radius `radius` at (x, z) fits entirely in the sector (and on the plate). */
function fitsSector(x: number, z: number, radius: number, sector: Sector, total: number): boolean {
  if (Math.hypot(x, z) + radius > PLATE.usableRadius + 1e-9) return false;
  if (total === 1) return true;
  if (Math.hypot(x, z) - radius < PLATE.hubRadius - 1e-9) return false;
  if (angleInSector(x, z, sector.start) > sector.span) return false;
  return (
    distanceToRay(x, z, sector.start) >= radius - 1e-9 &&
    distanceToRay(x, z, sector.start + sector.span) >= radius - 1e-9
  );
}

/** Sunflower (phyllotaxis) points on the usable disc, spaced about half a radius apart. */
function candidates(radius: number): { x: number; z: number }[] {
  const spacing = Math.max(radius * 0.5, 1e-3);
  const count = Math.min(MAX_CANDIDATES, Math.ceil((PLATE.usableRadius / spacing) ** 2));
  return Array.from({ length: count }, (_, i) => {
    const r = PLATE.usableRadius * Math.sqrt((i + 0.5) / count);
    const a = i * GOLDEN_ANGLE;
    return { x: Math.cos(a) * r, z: Math.sin(a) * r };
  });
}

interface Pending {
  key: string;
  itemId: string;
  foodId: string;
  meal: Meal;
  scale: number;
}

/** How much room the piece has before exceeding the allowed overlap (≥ 1 is acceptable). */
function clearance(x: number, z: number, radius: number, placed: readonly PlatePiece[]): number {
  let worst = Infinity;
  for (const other of placed) {
    const allowed = (radius + other.radius) * (1 - PLATE.maxOverlap);
    worst = Math.min(worst, Math.hypot(x - other.x, z - other.z) / allowed);
  }
  return worst;
}

/** Packs a sector's pieces; shrinks them until they fit (on the last attempt, takes the best). */
function packSector(
  pending: readonly Pending[],
  sector: Sector,
  total: number,
  attempt = 0,
): PlatePiece[] {
  const last = attempt === MAX_ATTEMPTS - 1;
  const shrink = SHRINK ** attempt;
  const points = candidates(PLATE.pieceRadius * shrink).sort(
    (a, b) =>
      Math.hypot(a.x - sector.anchorX, a.z - sector.anchorZ) -
      Math.hypot(b.x - sector.anchorX, b.z - sector.anchorZ),
  );
  const placed: PlatePiece[] = [];
  for (const piece of pending) {
    const radius = PLATE.pieceRadius * piece.scale * shrink;
    const inside = points.filter((p) => fitsSector(p.x, p.z, radius, sector, total));
    let spot = inside.find((p) => clearance(p.x, p.z, radius, placed) >= 1);
    if (!spot) {
      if (!last) return packSector(pending, sector, total, attempt + 1);
      // Plate too full even at the minimum size: the piece goes to the sector's freest spot
      spot = inside.reduce<{ x: number; z: number; free: number }>(
        (best, p) => {
          const free = clearance(p.x, p.z, radius, placed);
          return free > best.free ? { ...p, free } : best;
        },
        { x: sector.anchorX, z: sector.anchorZ, free: -Infinity },
      );
    }
    placed.push({
      ...piece,
      x: spot.x,
      z: spot.z,
      rotation: (hashString(piece.key) / 0x100000000) * Math.PI * 2,
      scale: piece.scale * shrink,
      radius,
    });
  }
  return placed;
}

/**
 * Lays out the day's items on the plate. `meals` are the day's meals (sectors stay stable even
 * with empty meals); items from meals outside the list still get a sector.
 */
export function plateLayout(items: readonly PlateItem[], meals: readonly Meal[] = []): PlateLayout {
  const sectors = plateSectors(items, meals);
  const entries: PlateEntry[] = [];
  const byMeal = new Map<Meal, Pending[]>();
  for (const item of items) {
    const { scales, multiplier } = piecesFor(item.count);
    entries.push({
      itemId: item.id,
      foodId: item.foodId,
      meal: item.meal,
      count: item.count,
      pieces: scales.length,
      multiplier,
    });
    const list = byMeal.get(item.meal) ?? [];
    scales.forEach((scale, index) =>
      list.push({
        key: `${item.id}#${index}`,
        itemId: item.id,
        foodId: item.foodId,
        meal: item.meal,
        scale,
      }),
    );
    byMeal.set(item.meal, list);
  }
  const pieces = sectors.flatMap((meal, index) =>
    packSector(byMeal.get(meal) ?? [], sectorAt(index, sectors.length), sectors.length),
  );
  return { pieces, entries };
}
