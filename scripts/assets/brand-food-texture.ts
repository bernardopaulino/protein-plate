/**
 * The food models' shared texture in the brand's tones. Kenney's palette is a toy box (pink
 * cartons, purple bowls, blue fish) and fought with the sober page around the plate. The food keeps
 * its lightness (so each piece still reads) and part of its own hue:
 * - warm colors (bread, eggs, meat, fruit) lean towards --accent and lose saturation;
 * - greens take the brand green's hue;
 * - blues, purples, pinks and cold greys leave: they become the cream-to-green scale of the meals.
 */
import sharp from "sharp";

type Rgb = readonly [number, number, number];

/** Dark to light: --meal-jantar, --primary, --meal-lanche, --meal-pequeno-almoco, --accent, cream. */
const RAMP: readonly (readonly [number, Rgb])[] = [
  [0, [18, 63, 41]],
  [0.3, [31, 107, 69]],
  [0.5, [111, 158, 130]],
  [0.68, [200, 201, 176]],
  [0.84, [230, 220, 195]],
  [1, [255, 253, 248]],
];
const BRAND_GREEN_HUE = 150;
const ACCENT_HUE = 34;

const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

function ramp(lightness: number): Rgb {
  const next = RAMP.findIndex(([stop]) => stop >= lightness);
  if (next <= 0) return RAMP[next === 0 ? 0 : RAMP.length - 1]![1];
  const [from, a] = RAMP[next - 1]!;
  const [to, b] = RAMP[next]!;
  return mix(a, b, (lightness - from) / (to - from));
}

function toHsl([r, g, b]: Rgb): { h: number; s: number; l: number } {
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  const [R, G, B] = [r / 255, g / 255, b / 255];
  const sector = max === R ? ((G - B) / d + 6) % 6 : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
  return { h: sector * 60, s, l };
}

function fromHsl(h: number, s: number, l: number): Rgb {
  const a = s * Math.min(l, 1 - l);
  const channel = (n: number) => {
    const k = (n + h / 30) % 12;
    return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
  };
  return [channel(0), channel(8), channel(4)];
}

/** One color of the pack's palette, in the brand's tones. */
function brandFoodColor(color: Rgb): Rgb {
  const { h, s, l } = toHsl(color);
  const luminance = (0.2126 * color[0] + 0.7152 * color[1] + 0.0722 * color[2]) / 255;
  const warm = h <= 65 || h >= 350;
  if (l > 0.93) return ramp(luminance); // whites: rice, eggs, dairy
  // Near-black (seaweed, seeds, pans) stays dark, without its blue cast
  if (l < 0.38 && s < 0.25) return fromHsl(ACCENT_HUE, Math.min(s, 0.12), l);
  if (warm && s >= 0.12) return fromHsl(h + (ACCENT_HUE - h) * (h >= 350 ? 0 : 0.35), s * 0.55, l);
  if (h > 65 && h < 175 && s >= 0.12) return fromHsl(BRAND_GREEN_HUE, s * 0.6, l * 0.92);
  return ramp(luminance);
}

/** Recolors raw RGB or RGBA pixels in place. */
function brandFoodPixels(pixels: Uint8Array, channels: number): void {
  for (let i = 0; i < pixels.length; i += channels) {
    const [r, g, b] = brandFoodColor([pixels[i]!, pixels[i + 1]!, pixels[i + 2]!]);
    pixels[i] = Math.round(r);
    pixels[i + 1] = Math.round(g);
    pixels[i + 2] = Math.round(b);
  }
}

interface GltfJson {
  images?: { bufferView: number; mimeType: string }[];
  buffers: { byteLength: number }[];
  bufferViews: { byteOffset?: number; byteLength: number }[];
}

const align4 = (n: number) => (n + 3) & ~3;

/** The same optimized .glb (one JSON and one BIN chunk) with its embedded texture recolored. */
export async function withBrandTexture(glb: Buffer): Promise<Buffer> {
  const jsonLength = glb.readUInt32LE(12);
  const json = JSON.parse(glb.toString("utf8", 20, 20 + jsonLength)) as GltfJson;
  const bin = glb.subarray(28 + jsonLength);
  if (json.images?.length !== 1) throw new Error("Esperava uma só textura (a paleta do pacote).");
  const image = json.images[0]!;

  const parts: Buffer[] = [];
  let length = 0;
  for (const [i, view] of json.bufferViews.entries()) {
    const start = view.byteOffset ?? 0;
    let data = bin.subarray(start, start + view.byteLength);
    if (i === image.bufferView) {
      const raw = await sharp(data).raw().toBuffer({ resolveWithObject: true });
      brandFoodPixels(raw.data, raw.info.channels);
      const { width, height, channels } = raw.info;
      data = await sharp(raw.data, { raw: { width, height, channels } })
        .webp({ quality: 90 })
        .toBuffer();
      image.mimeType = "image/webp";
    }
    view.byteOffset = length;
    view.byteLength = data.length;
    const padded = Buffer.alloc(align4(data.length));
    data.copy(padded);
    parts.push(padded);
    length += padded.length;
  }
  json.buffers[0]!.byteLength = length;

  const text = Buffer.from(JSON.stringify(json), "utf8");
  const jsonChunk = Buffer.alloc(align4(text.length), " ");
  text.copy(jsonChunk);
  const header = Buffer.alloc(20);
  header.write("glTF", 0, "ascii");
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(28 + jsonChunk.length + length, 8);
  header.writeUInt32LE(jsonChunk.length, 12);
  header.write("JSON", 16, "ascii");
  const binHeader = Buffer.alloc(8);
  binHeader.writeUInt32LE(length, 0);
  binHeader.write("BIN\0", 4, "ascii");
  return Buffer.concat([header, jsonChunk, binHeader, ...parts]);
}
