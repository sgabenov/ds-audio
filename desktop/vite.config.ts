import { defineConfig } from "vite";

const target = process.env.DSAUDIO_BUILD_TARGET ?? (process.platform === "win32" ? "windows" : process.platform);

export default defineConfig({
  base: "./",
  worker: { rollupOptions: { output: { inlineDynamicImports: true } } },
  define: { "import.meta.env.DSAUDIO_WINDOWS": target === "windows" },
  server: { port: 5173, strictPort: true, watch: { ignored: ["**/.mygo/**", "**/build/**"] } },
});
