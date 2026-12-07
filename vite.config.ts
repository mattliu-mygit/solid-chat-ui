import solid from "@solidjs/vite-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [solid()],
  // `npm run gallery` serves gallery/index.html here.
  server: { host: "localhost", port: 5190, strictPort: true },
  // `npm run build` compiles the components to dist/index.js. Solid stays external: the app's copy
  // is the only one on the page.
  build: {
    lib: { entry: "src/index.ts", formats: ["es"], fileName: "index" },
    rolldownOptions: { external: [/^solid-js(\/|$)/, /^@solidjs\/web(\/|$)/] },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
  },
});
