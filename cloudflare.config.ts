import { defineConfig, triggers } from "cf/config";

export default defineConfig({
  worker: {
    name: "3d-maze-game",
    compatibilityDate: "2026-12-17",
    workersDev: false,
    previewUrls: false,
    triggers: [triggers.fetch({ pattern: "3dmazegame.takumi-tokunaga.com/*" })],
    assets: { notFoundHandling: "single-page-application" },
  },
});
