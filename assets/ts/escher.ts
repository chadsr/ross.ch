const SVG_NAMESPACE_URI = "http://www.w3.org/2000/svg";
const CLASS_ISO_FACE = "iso-face";
const CLASS_ISO_TOP = "iso-top";
const CLASS_ISO_LEFT = "iso-left";
const CLASS_ISO_RIGHT = "iso-right";
const CLASS_ISO_BACK_RIGHT = "iso-back-right";
const CLASS_ISO_BACK_LEFT = "iso-back-left";
const CLASS_ISO_BOTTOM = "iso-bottom";
const CLASS_ISO_GRID = "iso-grid";
const SVG_ID = "isobg";
const CLASS_ISO = "iso";

export default class EscherCubes {
  // viewBox units per cube edge
  private static readonly CUBE = 100;

  /**
   * The lattice as one SVG. It starts half a cube above the viewBox, so a viewBox sized to the
   * widest viewport lets narrower ones crop it.
   */
  static svg(width: number, height: number): string {
    const cube = this.CUBE;
    const innerAngle = 60;
    const columns = Math.ceil(width / (2 * this.sineOf(innerAngle) * cube) + 0.5);
    const rows = Math.ceil((height + cube / 2) / (cube * 1.5));

    const cubes: Array<[number, number, number]> = [];
    for (let z = 0; z < rows; z++) {
      for (let x = 0; x < columns; x++) {
        const column = x - (z % 2) * 0.5; // odd rows sit half a cube to the left
        cubes.push([column, column, z * 1.5 - 0.5]);
      }
    }

    const cubesSvg = cubes.map(([x, , z]) => this.cube(x, z, innerAngle)).join("");
    const grid = `<path class="${CLASS_ISO_GRID}" d="${this.grid(cubes, cube, innerAngle)}"/>`;

    return (
      `<svg xmlns="${SVG_NAMESPACE_URI}" id="${SVG_ID}" class="${SVG_ID}" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMinYMin slice">` +
      `${cubesSvg}${grid}</svg>`
    );
  }

  private static cube(x: number, z: number, innerAngle: number): string {
    const round = (n: number) => Number(n.toFixed(3));
    const faces = this.faces(this.CUBE, innerAngle, true)
      .map(([className, matrix]) => {
        const [a, b, c, d, e, f] = matrix.map(round);
        return `<rect class="${className} ${CLASS_ISO_FACE}" width="${this.CUBE}" height="${this.CUBE}" transform="matrix(${a} ${b} ${c} ${d} ${e} ${f})"/>`;
      })
      .join("");
    const origin = [this.calcX(this.CUBE, innerAngle, x, x), this.calcY(this.CUBE, x, x, z)].map(round);

    return `<g class="${CLASS_ISO}" transform="translate(${origin[0]} ${origin[1]})">${faces}</g>`;
  }

  static faces(cubeSize: number, innerAngle: number, renderHiddenSides: boolean): Array<[string, number[]]> {
    const outerAngle = 90 - innerAngle;
    const sineInner = this.sineOf(innerAngle);
    const sineOuter = this.sineOf(outerAngle);

    const faces: Array<[string, number[]]> = [];

    if (renderHiddenSides === true) {
      faces.push(
        [CLASS_ISO_BACK_RIGHT, [sineInner, sineOuter, 0, 1, this.sineRule(cubeSize, innerAngle), 0]],
        [CLASS_ISO_BACK_LEFT, [sineInner, -sineOuter, 0, 1, 0, cubeSize / 2]],
        [CLASS_ISO_BOTTOM, [sineInner, -sineOuter, sineInner, sineOuter, 0, cubeSize * 1.5]],
      );
    }

    faces.push(
      [CLASS_ISO_TOP, [sineInner, -sineOuter, sineInner, sineOuter, 0, cubeSize / 2]],
      [CLASS_ISO_LEFT, [sineInner, sineOuter, 0, 1, 0, cubeSize / 2]],
      [CLASS_ISO_RIGHT, [sineInner, -sineOuter, 0, 1, this.sineRule(cubeSize, innerAngle), cubeSize]],
    );

    return faces;
  }

  static grid(cubes: Array<[number, number, number]>, cubeSize: number, innerAngle: number): string {
    const round = (n: number) => Math.round(n * 1000) / 1000;
    const faces = this.faces(cubeSize, innerAngle, false); // hidden faces sit under the visible ones
    const edges = new Set<string>();

    for (const [xPos, yPos, zPos] of cubes) {
      const originX = this.calcX(cubeSize, innerAngle, xPos, yPos);
      const originY = this.calcY(cubeSize, xPos, yPos, zPos);

      for (const [, matrix] of faces) {
        const [a, b, c, d, e, f] = matrix;
        const corner = (u: number, v: number): [number, number] => [
          round(originX + a * u + c * v + e),
          round(originY + b * u + d * v + f),
        ];
        const corners = [corner(0, 0), corner(cubeSize, 0), corner(cubeSize, cubeSize), corner(0, cubeSize)];

        for (let i = 0; i < 4; i++) {
          // same key and dash start whichever end the edge is listed from
          const [start, end] = [corners[i], corners[(i + 1) % 4]].sort((p, q) => p[0] - q[0] || p[1] - q[1]);
          edges.add(`${start[0]} ${start[1]} ${end[0]} ${end[1]}`);
        }
      }
    }

    return [...edges].map((edge) => "M" + edge).join("");
  }

  static calcX(size: number, innerAngle: number, x: number, y: number): number {
    const sineInner = this.sineOf(innerAngle);
    return x * sineInner * size + y * sineInner * size;
  }

  static calcY(size: number, x: number, y: number, z: number): number {
    return x * (size / 2) - (y * size) / 2 - -z * size;
  }

  static sineOf(deg: number): number {
    const denom = 180 / deg;
    return Math.sin(Math.PI / denom);
  }

  static sineRule(len: number, deg: number): number {
    return this.sineOf(deg) * (len / this.sineOf(90));
  }
}
