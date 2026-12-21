import { describe, it, expect } from "vitest";
import EscherCubes from "../../assets/ts/escher";

const edges = (cubes: Array<[number, number, number]>) => EscherCubes.grid(cubes, 100, 60).split("M").filter(Boolean);

describe("Escher grid", () => {
  it("draws each of a cube's 9 visible edges once, although its 3 faces list 12", () => {
    const cube = edges([[0, 0, 0]]);

    expect(cube).toHaveLength(9);
    expect(new Set(cube).size).toBe(9);
  });

  it("draws the edge two cubes share only once", () => {
    expect(
      edges([
        [0, 0, 0],
        [1, 1, 0],
      ]),
    ).toHaveLength(17);
  });
});

describe("Escher background", () => {
  const svg = EscherCubes.svg(2880, 1200);

  it("fills the viewBox with rows alternating by half a cube", () => {
    expect(svg.match(/<g class="iso"/g)).toHaveLength(9 * 18);
    expect(svg).toContain('translate(0 -50)"><rect class="iso-back-right iso-face"');
    expect(svg).toContain('translate(-86.603 100)"');
    expect(svg).toContain('viewBox="0 0 2880 1200"');
  });

  it("reaches the right edge on every row, the half-shifted ones too", () => {
    const rightmost = new Map<string, number>();
    for (const [, x, y] of svg.matchAll(/translate\((-?[\d.]+) (-?[\d.]+)\)"/g)) {
      rightmost.set(y, Math.max(rightmost.get(y) ?? 0, Number(x) + 173.205));
    }

    expect(rightmost.size).toBe(9);
    expect(Math.min(...rightmost.values())).toBeGreaterThanOrEqual(2880);
  });
});
