const SVG_NAMESPACE_URI = "http://www.w3.org/2000/svg";
const SVG_ID = "isobg";
const TEMPLATE_ID = "iso-cube";
const CLASS_ISO = "iso";
const CLASS_ISO_MESH = "iso-mesh";
const CLASS_ISO_FACE = "iso-face";
const CLASS_ISO_TOP = "iso-top";
const CLASS_ISO_LEFT = "iso-left";
const CLASS_ISO_RIGHT = "iso-right";
const CLASS_ISO_BACK_RIGHT = "iso-back-right";
const CLASS_ISO_BACK_LEFT = "iso-back-left";
const CLASS_ISO_BOTTOM = "iso-bottom";
const CLASS_ISO_GRID = "iso-grid";
const CLASS_ISO_GRID_SVG = "isobg-grid";
const CLASS_ISO_HIDDEN = "iso-hidden";
const CLASS_ISO_FLOW = "iso-flow";

type Point = [number, number];
type Face = [string, number[]];

/** Far faces first. */
const FACES: Face[] = [
  [CLASS_ISO_BACK_RIGHT, [0.5, 0.5, 0, 1, 1, 0]],
  [CLASS_ISO_BACK_LEFT, [0.5, -0.5, 0, 1, 0, 1]],
  [CLASS_ISO_BOTTOM, [0.5, -0.5, 0.5, 0.5, 0, 3]],
  [CLASS_ISO_TOP, [0.5, -0.5, 0.5, 0.5, 0, 1]],
  [CLASS_ISO_LEFT, [0.5, 0.5, 0, 1, 0, 1]],
  [CLASS_ISO_RIGHT, [0.5, -0.5, 0, 1, 1, 2]],
];

const at = ([x, y]: Point): string => `${x} ${y}`;

const point = (key: string): Point => key.split(" ").map(Number) as Point;

const edge = (a: Point, b: Point): string =>
  a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]) ? `${at(a)} ${at(b)}` : `${at(b)} ${at(a)}`;

const ends = (key: string): [Point, Point] => {
  const [x1, y1, x2, y2] = key.split(" ").map(Number);

  return [
    [x1, y1],
    [x2, y2],
  ];
};

const corners = ([, [a, b, c, d, e, f]]: Face, [x, y]: Point = [0, 0]): Point[] => [
  [x + e, y + f],
  [x + e + 2 * a, y + f + 2 * b],
  [x + e + 2 * a + 2 * c, y + f + 2 * b + 2 * d],
  [x + e + 2 * c, y + f + 2 * d],
];

const edges = (faces: Face[], cubes: Point[] = [[0, 0]]): Set<string> => {
  const all = new Set<string>();

  for (const corner of cubes) {
    for (const face of faces) {
      const [a, b, c, d] = corners(face, corner);

      all.add(edge(a, b));
      all.add(edge(b, c));
      all.add(edge(c, d));
      all.add(edge(d, a));
    }
  }

  return all;
};

const centre: Point = [1, 2];
const visible = FACES.slice(3);

/** Cubes of a tone never share an edge. */
const TONES = 3;
const tone = ([x, y]: Point): number => ((x + y + 1) / 2) % TONES;

const rect = ([className, matrix]: Face): string =>
  `<rect class="${className} ${CLASS_ISO_FACE}" width="2" height="2" transform="matrix(${matrix.join(" ")})"/>`;

const CUBE =
  `<g id="${TEMPLATE_ID}">` +
  FACES.slice(0, 3).map(rect).join("") +
  // back edges, showing through the translucent faces
  `<path class="${CLASS_ISO_HIDDEN}" d="${[...edges(FACES)]
    .filter((key) => !edges(visible).has(key))
    .map((key) => "M" + key)
    .join("")}"/>` +
  visible.map(rect).join("") +
  "</g>";

/** Starts above the viewBox; narrower viewports crop it. */
export default class EscherCubes {
  /** ViewBox units per cube edge. */
  static readonly SIZE = 64;

  /** The fewest and the most cubes in a mesh, a hover group. */
  static readonly MESH_MIN = 2;
  static readonly MESH_MAX = 4;

  /** Mesh radius, in cube edges. */
  static readonly MESH_REACH = 6;

  static svg(width: number, height: number, seed = Math.random()): string {
    const step = [this.SIZE * Math.sin(Math.PI / 3), this.SIZE / 2];
    const columns = Math.ceil(width / (2 * step[0]) + 0.5);
    const rows = Math.ceil((height + this.SIZE / 2) / (this.SIZE * 1.5));
    const cubes: Point[] = [];

    for (let z = 0; z < rows; z++) {
      for (let x = 0; x < columns; x++) {
        cubes.push([2 * x - (z % 2), 3 * z - 1]); // odd rows sit half a cube to the left
      }
    }

    const random = this.random(seed);
    const lattice = this.lattice(cubes);
    const reach = this.MESH_REACH * this.SIZE;
    const farness = (a: Point, b: Point) => Math.hypot((a[0] - b[0]) * step[0], (a[1] - b[1]) * step[1]);
    const open = Array.from({ length: TONES }, () => new Set<number>());

    for (const index of this.shuffle(
      cubes.map((_, index) => index),
      random,
    )) {
      open[tone(cubes[index])].add(index);
    }
    let body = "";

    for (const left of open) {
      while (left.size > 0) {
        // least-neighboured cube first, so none is stranded
        const around = (index: number) =>
          [...left].filter((other) => farness(cubes[other], cubes[index]) <= reach).length;
        const first = [...left].reduce((a, b) => (around(a) <= around(b) ? a : b));
        const size = this.meshSize(left.size, random);
        const mesh = [first];

        while (mesh.length < size) {
          const apart = [...left]
            .filter((index) => !mesh.includes(index))
            .sort((a, b) => farness(cubes[a], cubes[first]) - farness(cubes[b], cubes[first]));
          const near = apart.filter((index) => farness(cubes[index], cubes[first]) <= reach);

          mesh.push(near.length > 0 ? this.pick(near, random) : apart[0]);
        }

        for (const index of mesh) {
          left.delete(index);
        }

        body += `<g class="${CLASS_ISO_MESH}">`;

        for (const index of mesh) {
          body += `<use class="${CLASS_ISO}" href="#${TEMPLATE_ID}" x="${cubes[index][0]}" y="${cubes[index][1]}"/>`;
        }

        for (const [position, index] of mesh.entries()) {
          for (const other of mesh.slice(position + 1)) {
            const [from, to] = random() < 0.5 ? [index, other] : [other, index];
            const way = this.shortest(lattice, cubes[from], cubes[to], random);
            const steps = way.slice(1).map(([sx, sy], i) => `${sx - way[i][0]} ${sy - way[i][1]}`);

            body += `<path class="${CLASS_ISO_FLOW}" d="m${at(way[0])}l${steps.join(" ")}"/>`;
          }
        }

        body += "</g>";
      }
    }

    const grid = [...edges(visible, cubes)].map((key) => "M" + key).join("");
    const scale = `scale(${step.map((n) => n.toFixed(3)).join(" ")})`;
    const root = `<svg xmlns="${SVG_NAMESPACE_URI}" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMinYMin slice"`;

    // the grid in a sibling <svg>, for its own layer
    return (
      `${root} id="${SVG_ID}" class="${SVG_ID}"><defs>${CUBE}</defs><g transform="${scale}">${body}</g></svg>` +
      `${root} class="${SVG_ID} ${CLASS_ISO_GRID_SVG}"><path class="${CLASS_ISO_GRID}" transform="${scale}" d="${grid}"/></svg>`
    );
  }

  /** Random size, leaving enough cubes for another mesh. */
  private static meshSize(left: number, random: () => number): number {
    const sizes = this.MESH_MAX - this.MESH_MIN + 1;
    let size = this.MESH_MIN + Math.floor(random() * sizes);

    if (left < size) {
      size = left;
    } else if (left - size > 0 && left - size < this.MESH_MIN) {
      size = left <= this.MESH_MAX ? left : left - this.MESH_MIN;
    }

    return size;
  }

  private static nodes(corner: Point): Set<string> {
    const middle: Point = [corner[0] + centre[0], corner[1] + centre[1]];

    return new Set([...visible.flatMap((face) => corners(face, corner)), middle].map(at));
  }

  /** Shortest path, ties broken at random. BFS runs from `to`. */
  private static shortest(lattice: Map<string, string[]>, from: Point, to: Point, random: () => number): Point[] {
    const own = this.nodes(from);
    const goals: Point[] = [
      [to[0] + centre[0], to[1]],
      [to[0] + centre[0], to[1] + centre[1]],
    ];
    const dist = new Map<string, number>(goals.map((goal) => [at(goal), 0]));

    for (const [node, d] of dist) {
      for (const next of lattice.get(node) ?? []) {
        if (!own.has(next) && !dist.has(next)) {
          dist.set(next, d + 1);
        }
      }
    }

    const out = [...own].flatMap((corner) =>
      (lattice.get(corner) ?? [])
        .filter((node) => !own.has(node) && dist.has(node))
        .map((node) => [corner, node] as [string, string]),
    );
    const best = Math.min(...out.map(([, node]) => dist.get(node) as number));
    const [start, first] = this.pick(
      out.filter(([, node]) => dist.get(node) === best),
      random,
    );
    const way = [start, first];

    for (let node = first; (dist.get(node) as number) > 0;) {
      node = this.pick(
        (lattice.get(node) ?? []).filter((next) => dist.get(next) === (dist.get(node) as number) - 1),
        random,
      );
      way.push(node);
    }

    return way.map(point);
  }

  private static lattice(cubes: Point[]): Map<string, string[]> {
    const lattice = new Map<string, string[]>();

    for (const key of edges(visible, cubes)) {
      const [a, b] = ends(key).map(at);

      lattice.set(a, [...(lattice.get(a) ?? []), b]);
      lattice.set(b, [...(lattice.get(b) ?? []), a]);
    }

    return lattice;
  }

  private static pick<T>(options: T[], random: () => number): T {
    return options[Math.floor(random() * options.length)];
  }

  private static shuffle<T>(items: T[], random: () => number): T[] {
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));

      [items[i], items[j]] = [items[j], items[i]];
    }

    return items;
  }

  /** mulberry32: same seed, same lattice. */
  private static random(seed: number): () => number {
    let state = Math.floor(seed * 4294967296);

    return () => {
      state = (state + 0x6d2b79f5) | 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;

      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
}
