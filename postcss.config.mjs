import postcssPresetEnv from "postcss-preset-env";
import purgeCSSPlugin from "@fullhuman/postcss-purgecss";
import calcPlugin from "postcss-calc";
import autoprefixer from "autoprefixer";

export default {
  plugins: [
    postcssPresetEnv(),
    calcPlugin(),
    purgeCSSPlugin({
      content: ["./hugo_stats.json"],
      safelist: ["success", "error", "theme-toggle"],
      defaultExtractor: (content) => {
        const els = JSON.parse(content).htmlElements;
        return [...(els.tags || []), ...(els.classes || []), ...(els.ids || [])];
      },
    }),
    autoprefixer(),
  ],
};
