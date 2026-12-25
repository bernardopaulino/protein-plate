import { readFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { MODEL_URLS } from "@/content/food-models.generated";

/** The texture embedded in a model, as raw RGB. */
async function texture(url: string) {
  const glb = readFileSync(join(import.meta.dirname, "..", "..", "public", url));
  const jsonLength = glb.readUInt32LE(12);
  const json = JSON.parse(glb.toString("utf8", 20, 20 + jsonLength));
  expect(glb.readUInt32LE(8)).toBe(glb.length);
  const view = json.bufferViews[json.images[0].bufferView];
  const start = 28 + jsonLength + (view.byteOffset ?? 0);
  return sharp(glb.subarray(start, start + view.byteLength))
    .removeAlpha()
    .raw()
    .toBuffer();
}

describe("cores dos alimentos no prato 3D", () => {
  it("nenhum modelo traz os rosas, roxos e azuis vivos da paleta original", async () => {
    for (const [name, url] of Object.entries(MODEL_URLS)) {
      const pixels = await texture(url);
      let vivid = 0;
      for (let i = 0; i < pixels.length; i += 3) {
        const [g, b] = [pixels[i + 1]!, pixels[i + 2]!];
        // Blue well above green: blue, purple or pink
        if (b - g > 40) vivid++;
      }
      expect(vivid, name).toBe(0);
    }
  });
});
