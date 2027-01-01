import { readFileSync } from "node:fs";
import { join } from "node:path";
import { build, type Plugin } from "vite";
import { additions } from "./additions.ts";
import { parseAssets } from "./assets.ts";
import { type Bundled, listLibraries } from "./libraries.ts";
import { renderPage } from "./page.ts";

/** Opens at /credits. On Vercel that needs `cleanUrls`, in vercel.json. */
const PAGE = "credits.html";
/** Where Vite lists the libraries in the build. It is removed once it has been read. */
const LIBRARIES = "libraries.json";

/** Adds the credits page to the build, and to the development server. */
export function credits(): Plugin {
  let root: string;
  return {
    name: "credits",
    config: () => ({ build: { license: { fileName: LIBRARIES } } }),
    configResolved(config) {
      root = config.root;
    },
    generateBundle: {
      // After Vite has added its list.
      order: "post",
      handler(_, bundle) {
        const list = bundle[LIBRARIES];
        if (list?.type !== "asset") throw new Error("Vite didn't list the libraries in the build.");
        const bundled = JSON.parse(String(list.source)) as Bundled[];
        Reflect.deleteProperty(bundle, LIBRARIES);
        this.emitFile({ type: "asset", fileName: PAGE, source: createPage(root, bundled) });
      },
    },
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const [path] = (request.url ?? "").split("?");
        if (path !== "/credits") return next();
        try {
          // Only a build knows what ships. This one takes about a second, and writes nothing.
          const page = await buildPage(root, server.config.configFile);
          response.setHeader("Content-Type", "text/html; charset=utf-8");
          response.end(page);
        } catch (error) {
          next(error);
        }
      });
    },
  };
}

async function buildPage(root: string, configFile: string | undefined) {
  const result = await build({
    root,
    configFile: configFile ?? false,
    logLevel: "warn",
    build: { write: false },
  });
  const outputs = [result].flat().flatMap((built) => ("output" in built ? built.output : []));
  const page = outputs.find(({ fileName }) => fileName === PAGE);
  if (page?.type !== "asset") throw new Error("The build has no credits page.");
  return page.source;
}

function createPage(root: string, bundled: Bundled[]) {
  const read = (file: string) => readFileSync(join(root, file), "utf8");
  const { author, license, repository } = JSON.parse(read("package.json")) as {
    author: string;
    license: string;
    repository: { url: string };
  };
  const address = repository.url.replace(/\.git$/, "");
  return renderPage({
    author,
    repository: address,
    licence: license,
    css: read("credits/credits.css"),
    assets: parseAssets(read("ASSETS.md"), `${address}/blob/HEAD/`),
    libraries: listLibraries(bundled, additions),
  });
}
