// Concentric-ring layout. Ring 0 holds exactly MIN_SLOTS frames around the
// viewer (a full 360° circle). When artworks exceed that, ring 1, 2, ... are
// generated automatically. A slot's position depends only on its index, so
// adding artworks never moves existing ones.

export const MIN_SLOTS = 4 // Changed from 20 to 4 for IELTS modules

// How far in front of a frame the camera stops (and where its floor hotspot sits)
export const VIEW_DISTANCE = 6

const SPACING = 6 // distance between frame centers along a ring
const RING_GAP = 10 // distance between rings
const FIRST_RADIUS = (MIN_SLOTS * SPACING) / (2 * Math.PI)

export function slotAt(index: number) {
  let ring = 0
  let offset = index

  for (;;) {
    const radius = FIRST_RADIUS + ring * RING_GAP
    const capacity = Math.round((2 * Math.PI * radius) / SPACING)

    if (offset < capacity) {
      // stagger odd rings by half a slot so frames don't line up radially
      const angle =
        (offset / capacity) * Math.PI * 2 + ((ring % 2) * Math.PI) / capacity
      const x = Math.sin(angle) * radius
      const z = -Math.cos(angle) * radius
      return {
        position: [x, 0, z] as [number, number, number],
        // local +z of the frame points toward the center
        rotationY: Math.atan2(-x, -z),
      }
    }

    offset -= capacity
    ring++
  }
}

// Radius of the outermost ring that holds `count` artworks (at least ring 0)
export function outerRadius(count: number): number {
  let ring = 0
  let offset = Math.max(count, MIN_SLOTS) - 1
  for (;;) {
    const radius = FIRST_RADIUS + ring * RING_GAP
    const capacity = Math.round((2 * Math.PI * radius) / SPACING)
    if (offset < capacity) return radius
    offset -= capacity
    ring++
  }
}

// Small seeded PRNG so procedural scenery is identical on every load
export const mulberry = (seed: number) => () => {
  seed |= 0
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

// Sakura trees: two staggered rings just outside the outermost gallery ring.
// -> [{ x, z, scale, rot, seed }]
export interface TreeSpot {
  x: number
  z: number
  scale: number
  rot: number
  seed: number
}

export function treeSpots(count: number): TreeSpot[] {
  const rnd = mulberry(2024)
  const R = outerRadius(count) + 17
  const spots: TreeSpot[] = []
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + (rnd() - 0.5) * 0.3
    const r = R + rnd() * 5
    spots.push({ x: Math.sin(a) * r, z: -Math.cos(a) * r, scale: 1.5 + rnd() * 0.6, rot: rnd() * 6.28, seed: 100 + i })
  }
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2 + (rnd() - 0.5) * 0.3
    const r = R + 17 + rnd() * 6
    spots.push({ x: Math.sin(a) * r, z: -Math.cos(a) * r, scale: 1.25 + rnd() * 0.5, rot: rnd() * 6.28, seed: 200 + i })
  }
  return spots
}
