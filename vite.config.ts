import { defineConfig as defineStartConfig } from "@lovable.dev/vite-tanstack-config";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsconfigPaths from "vite-tsconfig-paths";
import { tanstackRouter } from "@tanstack/router-plugin/vite";

const githubPagesBase = "/examcraft-paper-studio/";

const startConfig = defineStartConfig({
  tanstackStart: {
    // Lovable's server runtime hosts the private AI endpoint.
    server: { entry: "server" },
  },
});

const pagesConfig = defineConfig({
  // GitHub Pages serves the repository at this subpath.
  base: githubPagesBase,
  define: {
    "import.meta.env.VITE_STATIC_APP": JSON.stringify("true"),
  },
  plugins: [
    // The API route belongs to the Start server build, never to the browser bundle.
    tanstackRouter({ target: "react", autoCodeSplitting: true, routeFileIgnorePattern: "^api$" }),
    react(),
    tailwindcss(),
    tsconfigPaths(),
  ],
  build: {
    outDir: "dist",
  },
});

export default process.env["GITHUB_PAGES"] === "true" ? pagesConfig : startConfig;
