import { describe, it, expect } from "vitest";
import EscherCubes from "../../assets/ts/escher";

type Point = [number, number];

// STEP, COLUMNS and ROWS mirror escher.ts
const STEP: Point = [EscherCubes.SIZE * Math.sin(Math.PI / 3), EscherCubes.SIZE / 2];
const COLUMNS = Math.ceil(2880 / (2 * STEP[0]) + 0.5);
const ROWS = Math.ceil((1200 + EscherCubes.SIZE / 2) / (EscherCubes.SIZE * 1.5));
const key = ([x, y]: Point) => `${x} ${y}`;
const edgeKey = (a: Point, b: Point) => [key(a), key(b)].sort().join(" ");

const nodes = ([x, y]: Point) =>
  new Set(
    [
      [x + 1, y],
      [x + 2, y + 1],
      [x + 2, y + 3],
      [x + 1, y + 4],
      [x, y + 3],
      [x, y + 1],
      [x + 1, y + 2],
    ].map((node) => key(node as Point)),
  );

/** The points of an "m… l…" path. */
const way = (d: string) => {
  const [start, steps] = d.slice(1).split("l");
  const lengths = (steps ?? "").split(" ").map(Number);

  return lengths.reduce<Point[]>(
    (points, _, at) =>
      at % 2 ? points : [...points, [points.at(-1)![0] + lengths[at], points.at(-1)![1] + lengths[at + 1]]],
    [start.split(" ").map(Number) as Point],
  );
};

const svg = EscherCubes.svg(2880, 1200, 0.1);
const drawn = new Set(
  (svg.match(/class="iso-grid"[^>]* d="([^"]+)"/)?.[1] ?? "")
    .slice(1)
    .split("M")
    .map((edge) => {
      const [x1, y1, x2, y2] = edge.split(" ").map(Number);

      return edgeKey([x1, y1], [x2, y2]);
    }),
);
const lattice = new Map<string, string[]>();
for (const edge of drawn) {
  const [x1, y1, x2, y2] = edge.split(" ").map(Number);
  const a = key([x1, y1]);
  const b = key([x2, y2]);

  lattice.set(a, [...(lattice.get(a) ?? []), b]);
  lattice.set(b, [...(lattice.get(b) ?? []), a]);
}

/** Independent shortest-path oracle. */
function shortest(from: Point, to: Point) {
  const own = nodes(from);
  const dist = new Map<string, number>([
    [key([to[0] + 1, to[1]]), 0],
    [key([to[0] + 1, to[1] + 2]), 0],
  ]);
  for (const [node, d] of dist) {
    for (const next of lattice.get(node) ?? []) {
      if (!own.has(next) && !dist.has(next)) {
        dist.set(next, d + 1);
      }
    }
  }
  const out = [...own].flatMap((corner) =>
    (lattice.get(corner) ?? []).filter((node) => !own.has(node) && dist.has(node)),
  );

  return 2 + Math.min(...out.map((node) => dist.get(node) as number));
}

describe("Escher lattice", () => {
  it("draws each lattice edge once", () => {
    const edges =
      svg
        .match(/class="iso-grid"[^>]* d="([^"]+)"/)?.[1]
        .slice(1)
        .split("M") ?? [];

    expect(edges.length).toBeGreaterThan(1000);
    expect(drawn.size).toBe(edges.length);
  });

  it("fills the viewBox with rows alternating by half a cube, every cube one <use> of the cube in <defs>", () => {
    const cubes = [...svg.matchAll(/<use class="iso" href="#iso-cube" x="(-?\d+)" y="(-?\d+)"\/>/g)];
    const rightmost = new Map<number, number>();
    for (const [, x, y] of cubes) {
      rightmost.set(Number(y), Math.max(rightmost.get(Number(y)) ?? 0, Number(x) + 2));
    }

    expect(svg).toContain('viewBox="0 0 2880 1200"');
    expect(svg).toContain(`<use class="iso" href="#iso-cube" x="0" y="-1"/>`);
    expect(svg).toContain(`transform="scale(${STEP.map((n) => n.toFixed(3)).join(" ")})"`);
    expect(cubes).toHaveLength(COLUMNS * ROWS);
    expect(rightmost.size).toBe(ROWS);
    // covers the right edge, the half-shifted rows too
    for (const right of rightmost.values()) {
      expect(right * STEP[0]).toBeGreaterThanOrEqual(2880);
    }
  });

  it("gives every cube the same three back edges: the ones the grid leaves out", () => {
    const hidden = [...svg.matchAll(/class="iso-hidden" d="([^"]+)"/g)].map(([, d]) => d);
    const backEdges = hidden[0].split("M").filter(Boolean);

    expect(hidden).toHaveLength(1);
    expect(backEdges).toHaveLength(3);
    for (const edge of backEdges) {
      expect([...drawn]).not.toContain(edge);
    }

    // under the visible (translucent) faces
    expect(svg).toMatch(/class="iso-hidden" d="[^"]+"\/><rect class="iso-top /);
  });
});

describe("Escher meshes", () => {
  const meshes = svg
    .split('<g class="iso-mesh">')
    .slice(1)
    .map((mesh) => ({
      corners: [...mesh.matchAll(/<use class="iso" href="#iso-cube" x="(-?\d+)" y="(-?\d+)"\/>/g)].map(
        ([, x, y]) => [Number(x), Number(y)] as Point,
      ),
      paths: [...mesh.matchAll(/<path class="iso-flow" d="([^"]+)"\/>/g)].map(([, d]) => way(d)),
    }));
  const span = ({ corners }: (typeof meshes)[number]) =>
    Math.max(
      ...corners.flatMap((a, i) =>
        corners.slice(i + 1).map((b) => Math.hypot((a[0] - b[0]) * STEP[0], (a[1] - b[1]) * STEP[1])),
      ),
    );

  // two reachable cubes can be 2 × reach apart
  const TOGETHER = 2 * EscherCubes.MESH_REACH * EscherCubes.SIZE;
  // offsets of the six edge-sharing neighbours
  const BESIDE: Point[] = [
    [2, 0],
    [-2, 0],
    [1, -3],
    [-1, -3],
    [1, 3],
    [-1, 3],
  ];

  it("puts every cube in exactly one mesh of MESH_MIN to MESH_MAX cubes, of every size, none beside another in it", () => {
    const all = meshes.flatMap(({ corners }) => corners);
    const sizes = meshes.map(({ corners }) => corners.length);

    expect(new Set(all.map(key)).size).toBe(all.length);
    expect(all).toHaveLength(COLUMNS * ROWS);
    expect(sizes.every((size) => size >= EscherCubes.MESH_MIN && size <= EscherCubes.MESH_MAX)).toBe(true);
    expect(new Set(sizes).size).toBe(EscherCubes.MESH_MAX - EscherCubes.MESH_MIN + 1);
    for (const { corners } of meshes) {
      for (const [i, a] of corners.entries()) {
        for (const b of corners.slice(i + 1)) {
          expect(BESIDE.some(([dx, dy]) => a[0] + dx === b[0] && a[1] + dy === b[1])).toBe(false);
        }
      }
    }
    expect(meshes.every((mesh) => span(mesh) <= TOGETHER)).toBe(true);
  });

  it("joins each pair of a mesh by one shortest path, out of a corner of one and on to a top or a centre of the other", () => {
    for (const { corners, paths } of meshes) {
      const pairs = (corners.length * (corners.length - 1)) / 2;
      const joined = new Set<string>();

      expect(paths).toHaveLength(pairs);
      for (const path of paths) {
        const start = path[0];
        const end = path.at(-1)!;
        // a top vertex or the centre
        const to = corners.find(([x, y]) => x + 1 === end[0] && (y === end[1] || y + 2 === end[1]));
        // corners are shared between cubes, so try each
        const from = corners
          .filter((corner) => nodes(corner).has(key(start)))
          .find((corner) => to && path.length === shortest(corner, to));

        expect(to).toBeDefined();
        expect(from).toBeDefined();
        expect(key(start)).not.toBe(key([from![0] + 1, from![1] + 2]));
        expect(new Set(path.map(key)).size).toBe(path.length);
        for (let i = 1; i < path.length; i++) {
          expect(drawn.has(edgeKey(path[i - 1], path[i]))).toBe(true);
        }
        joined.add([key(from!), key(to!)].sort().join("|"));
      }
      expect(joined.size).toBe(pairs);
    }
  });

  it("routes the packets anew for every build, but alike for a seed", () => {
    expect(EscherCubes.svg(2880, 1200, 0.1)).toBe(svg);
    expect(EscherCubes.svg(2880, 1200, 0.1)).not.toBe(EscherCubes.svg(2880, 1200, 0.7));
  });
});
