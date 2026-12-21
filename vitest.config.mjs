import { cloudflareTest } from "@cloudflare/vitest-plugin";

export default {
  plugins: [cloudflareTest({ wrangler: { configPath: "./wrangler.jsonc" } })],
  test: {
    coverage: {
      // you can include other reporters, but 'json-summary' is required, json is recommended
      reporter: ["json-summary", "json"],
      reportOnFailure: true,
      // https://github.com/cloudflare/workers-sdk/issues/5266
      provider: "istanbul",
    },
  },
};
