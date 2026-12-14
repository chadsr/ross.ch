const SVG_NAMESPACE_URI = "http://www.w3.org/2000/svg";
const CLASS_ISO_FACE = "iso-face";
const CLASS_ISO_TOP = "iso-top";
const CLASS_ISO_LEFT = "iso-left";
const CLASS_ISO_RIGHT = "iso-right";
const CLASS_ISO_BACK_RIGHT = "iso-back-right";
const CLASS_ISO_BACK_LEFT = "iso-back-left";
const CLASS_ISO_BOTTOM = "iso-bottom";
const CLASS_ISO_GRID = "iso-grid";

export default class EscherCubes {
  // renderEscherCubes(outer container id, svg container id, x offset from origin, y offset from origin, cube edge length in px, inner angle of cube)
  static render(
    containerId: string,
    svgId: string,
    xOffset: number,
    yOffset: number,
    cubeSize: number,
    innerAngle: number,
    sidePaddingPx: number,
    renderHiddenSides = false,
  ): void {
    // Attempt to fetch the svg if it exists already
    const existing = document.getElementById(svgId);
    if (existing) {
      existing.parentNode.removeChild(existing); // delete it if it already exists, because we are going to re-render it
    }

    // Render svg container
    const parentSVG = document.createElementNS(SVG_NAMESPACE_URI, "svg");
    parentSVG.setAttribute("id", svgId);
    parentSVG.classList.add(svgId);

    // Get the container and append the svgId to it
    const container = document.getElementById(containerId);
    const containerPosition = container.getBoundingClientRect();
    container.append(parentSVG);

    const xCount = Math.ceil(containerPosition.width / cubeSize);
    const yCount = Math.ceil(containerPosition.height / cubeSize);

    const cubes: Array<[number, number, number]> = [];
    let odd = true;
    for (let y = 0; y < yCount; y++) {
      for (let x = 0; x < xCount; x++) {
        const zPos = y * 1.5 + yOffset;
        const xPos = x + xOffset - (odd ? 0 : 0.5); // odd rows sit half a cube to the left
        const yPos = xPos;
        cubes.push([xPos, yPos, zPos]);
        this.renderIsometricCube(parentSVG, cubeSize, innerAngle, xPos, yPos, zPos, sidePaddingPx, renderHiddenSides);
      }
      odd = !odd;
    }

    // appended last so the grid paints above the face fills
    const grid = document.createElementNS(SVG_NAMESPACE_URI, "path");
    grid.setAttribute("class", CLASS_ISO_GRID);
    grid.setAttribute("d", this.grid(cubes, cubeSize, innerAngle));
    parentSVG.append(grid);
  }

  // renderIsometricCube(parent SVG element, length of cube edges in px, inner angle of cube, x position, y position, z position, bool to render hidden sides of cube)
  static renderIsometricCube(
    parentSVG: SVGElement,
    cubeSize: number,
    innerAngle: number,
    xPos: number,
    yPos: number,
    zPos: number,
    sidePaddingPx: number,
    renderHiddenSides: boolean,
  ): void {
    const iso = document.createElementNS(SVG_NAMESPACE_URI, "g");
    iso.setAttribute("class", "iso");
    iso.setAttribute(
      "transform",
      "translate(" + this.calcX(cubeSize, innerAngle, xPos, yPos) + "," + this.calcY(cubeSize, xPos, yPos, zPos) + ")",
    );

    for (const [className, matrix] of this.faces(cubeSize, innerAngle, renderHiddenSides)) {
      const side = document.createElementNS(SVG_NAMESPACE_URI, "rect");
      side.setAttribute("x", "0");
      side.setAttribute("y", "0");
      side.setAttribute("width", cubeSize.toString());
      side.setAttribute("height", cubeSize.toString());
      side.setAttribute("class", className + " " + CLASS_ISO_FACE);
      side.setAttribute("transform", "matrix(" + matrix.join(" ") + ")");

      iso.appendChild(side);
    }

    parentSVG.append(iso);
  }

  static faces(cubeSize: number, innerAngle: number, renderHiddenSides: boolean): Array<[string, number[]]> {
    const outerAngle = 90 - innerAngle; // Calculate the outer angle by subtracting the inner angle from 90 degrees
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
