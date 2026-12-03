import { resolve } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig(({ command, mode }) => {
  if (command === "build" && mode !== "development") {
    process.env["NODE_ENV"] = "production";
  }

  return {
    css: {
      transformer: "lightningcss",
    },
    resolve: {
      alias: {
        "@": resolve(process.cwd(), "src"),
      },
      dedupe: [
        "react",
        "react-dom",
        "react/jsx-runtime",
        "react/jsx-dev-runtime",
        "@tanstack/react-query",
        "@tanstack/query-core",
      ],
    },
    server: {
      host: "0.0.0.0",
      port: 3000,
      allowedHosts: true,
      hmr: {
        overlay: false,
      },
    },
    plugins: [
      tailwindcss(),
      tsconfigPaths({ projects: ["./tsconfig.json"] }),
      tanstackStart({
        router: { routesDirectory: "React/routes", generatedRouteTree: "JavaScript/routeTree.gen.js", disableTypes: true },
        server: { entry: "server" },
      }),
      command === "build" ? nitro() : undefined,
      viteReact(),
    ],
  };
});
