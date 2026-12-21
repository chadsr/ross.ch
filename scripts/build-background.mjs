// Renders the Escher lattice into the SVG Hugo inlines.
import { mkdir, writeFile } from "node:fs/promises";
import EscherCubes from "../assets/ts/escher.ts";

const OUT = "assets/background.svg";
// 12 cube rows to a viewport height; 2.4:1, so narrower viewports crop it
const WIDTH = 2880;
const HEIGHT = 1200;

await mkdir("assets", { recursive: true });
await writeFile(OUT, EscherCubes.svg(WIDTH, HEIGHT));
