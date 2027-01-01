import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Additions } from "./libraries.ts";

/** These texts come from each library's repository, at the version given. */
const read = (file: string) => readFileSync(join(import.meta.dirname, "licences", file), "utf8");

const fiber = { name: "@react-three/fiber", version: "9.8.2" };
const three = { name: "three", version: "0.188.0" };

export const additions: Additions = {
  missingTexts: [{ ...fiber, text: read("react-three-fiber.txt") }],
  embedded: [
    {
      name: "react-reconciler",
      version: "0.34.0",
      identifier: "MIT",
      text: read("react-reconciler.txt"),
      within: fiber,
    },
    {
      name: "earcut",
      version: "3.0.2",
      identifier: "ISC",
      text: read("earcut.txt"),
      within: three,
    },
  ],
};
