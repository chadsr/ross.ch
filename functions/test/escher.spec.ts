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
