import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cn } from "./cn";

describe("cn e os tokens do tema", () => {
  it("um tamanho de letra do tema e uma cor convivem", () => {
    expect(cn("text-figure", "text-primary")).toBe("text-figure text-primary");
    expect(cn("text-lg", "text-hero")).toBe("text-lg text-hero");
  });

  it("nenhuma cor tem o nome de um tamanho (text-<nome> só faria uma das duas)", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    const theme = /@theme[^{]*\{([^}]*)\}/.exec(css)?.[1] ?? "";
    const names = (prefix: string) =>
      [...theme.matchAll(new RegExp(`--${prefix}-([a-z-]+?)(?:--[a-z-]+)?:`, "g"))].map(
        (m) => m[1],
      );
    const colors = new Set(names("color"));
    expect(colors.size).toBeGreaterThan(0);
    expect(names("text").filter((name) => colors.has(name))).toEqual([]);
  });
});
