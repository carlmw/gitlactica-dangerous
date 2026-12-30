import { ESLint } from "eslint";
import { describe, expect, test } from "vitest";

const eslint = new ESLint();

async function brokenRules(filePath: string, source: string) {
  const [result] = await eslint.lintText(source, { filePath });
  return result?.messages.map((message) => message.ruleId);
}

describe("imports in src/galaxy", () => {
  test.each([
    "three",
    "three/webgpu",
    "three/tsl",
    "three/addons/controls/OrbitControls.js",
    "react",
    "react/jsx-runtime",
    "react-dom",
    "react-dom/client",
    "@react-three/fiber",
    "@react-three/drei",
    "../scene",
    "../scene/Planet",
    "../hud/Timeline",
    "../../src/scene/Planet",
  ])("%s is rejected", async (name) => {
    const rejected = ["no-restricted-imports"];
    const file = "src/galaxy/example.ts";

    expect(await brokenRules(file, `import "${name}";`)).toEqual(rejected);
    expect(
      await brokenRules(file, `import type { A } from "${name}"; export type B = A;`),
    ).toEqual(rejected);
    expect(await brokenRules(file, `export * from "${name}";`)).toEqual(rejected);
  });

  test("nested files are checked too", async () => {
    expect(
      await brokenRules("src/galaxy/paths/example.ts", `import "../../scene/Ship";`),
    ).toEqual(["no-restricted-imports"]);
  });

  test.each([
    `export const load = () => import("three");`,
    `export type Vector = import("three").Vector3;`,
  ])("%s is rejected", async (source) => {
    expect(await brokenRules("src/galaxy/example.ts", source)).toEqual([
      "no-restricted-syntax",
    ]);
  });

  test.each(["./layout", "../history/types", "three-way-merge"])(
    "%s is allowed",
    async (name) => {
      expect(
        await brokenRules("src/galaxy/example.ts", `import "${name}";`),
      ).toEqual([]);
    },
  );
});

test("src/scene can import three.js", async () => {
  expect(await brokenRules("src/scene/example.ts", `import "three";`)).toEqual([]);
});
