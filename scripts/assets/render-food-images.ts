/**
 * Still images of the 3D food pieces, for the plates of the meals and the recipes: the app shows
 * the same pieces as the home page without loading three.js. Renders each model of public/models in
 * a headless Chromium (Playwright's, with the software renderer, so the result doesn't depend on
 * the graphics card), writes a transparent WebP with the content hash in the name to
 * public/food-images (long-lived cache, see public/_headers) and generates
 * src/content/food-images.generated.ts. Run it after fetch-food-models.ts:
 *   npx tsx scripts/assets/render-food-images.ts
 */
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { extname, join } from "node:path";
import { chromium } from "@playwright/test";
import { FOOD_MODELS, MODEL_URLS } from "../../src/content/food-models.generated";
import { FOODS } from "../../src/content/foods.generated";

const root = join(import.meta.dirname, "..", "..");
const outDir = join(root, "public", "food-images");
/** Shown at up to 60 px, on screens with up to 3 pixels per point. */
const SIZE = 192;

/**
 * The pack has no piece for these: the home page's plate uses the closest one, but on its own the
 * image would show another food (a shrimp as a mussel, a potato as an onion). They get no image.
 */
const NO_IMAGE: ReadonlySet<string> = new Set([
  "coelho",
  "figado-vaca",
  "camarao",
  "choco",
  "lulas",
  "polvo",
  "edamame",
  "soja-grao",
  "tempeh",
  "tofu-firme",
  "batata",
  "batata-doce",
  "mandioca",
  "sementes-abobora",
  "sementes-canhamo",
  "sementes-chia",
  "sementes-girassol",
  "sementes-linhaca",
  "sesamo",
  "ameixas",
  "figos",
  "framboesas",
  "kiwi",
  "manga",
  "melao",
  "mirtilos",
  "pessego",
  "roma",
  "tamaras",
  "courgette",
  "feijao-verde",
  "pepino",
]);

/** Runs in the page: every model from the same angle and light, filling the image. */
const RENDER = `
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

window.renderFoods = async (urls, size) => {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(size, size, false);
  const loader = new GLTFLoader();
  const images = {};
  for (const [name, url] of Object.entries(urls)) {
    const { scene: food } = await loader.loadAsync(url);
    food.rotation.y = -Math.PI / 5;
    const scene = new THREE.Scene();
    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.set(-2, 4, 3);
    scene.add(new THREE.HemisphereLight(0xffffff, 0xd9d4c4, 2.1), sun, food);
    food.updateMatrixWorld(true);

    const center = new THREE.Box3().setFromObject(food, true).getCenter(new THREE.Vector3());
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 100);
    camera.position.copy(center).add(new THREE.Vector3(0, 0.62, 1).normalize().multiplyScalar(20));
    camera.lookAt(center);
    camera.updateMatrixWorld(true);

    // The frame fits what the camera sees, not the box around the model (which is wider)
    const seen = new THREE.Box2();
    const point = new THREE.Vector3();
    food.traverse((mesh) => {
      if (!mesh.isMesh) return;
      const { position } = mesh.geometry.attributes;
      for (let i = 0; i < position.count; i++) {
        point.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
        point.applyMatrix4(camera.matrixWorldInverse);
        seen.expandByPoint(new THREE.Vector2(point.x, point.y));
      }
    });
    const middle = seen.getCenter(new THREE.Vector2());
    const extent = seen.getSize(new THREE.Vector2());
    const half = (Math.max(extent.x, extent.y) / 2) * 1.06;
    camera.left = middle.x - half;
    camera.right = middle.x + half;
    camera.top = middle.y + half;
    camera.bottom = middle.y - half;
    camera.updateProjectionMatrix();

    renderer.render(scene, camera);
    images[name] = renderer.domElement.toDataURL("image/webp", 0.86);
  }
  return images;
};
`;

const PAGE = `<!doctype html>
<script type="importmap">
  { "imports": { "three": "/three/build/three.module.js", "three/addons/": "/three/examples/jsm/" } }
</script>
<script type="module" src="/render.js"></script>`;

const TYPES: Record<string, string> = { ".js": "text/javascript", ".glb": "model/gltf-binary" };

// --- main ---

for (const id of NO_IMAGE) {
  if (!FOODS.some((f) => f.id === id))
    throw new Error(`NO_IMAGE tem um alimento que não existe: ${id}`);
}
// The pantry never gives a meal its plate
const modelOf = new Map(
  FOODS.filter((f) => f.role !== "pantry" && !NO_IMAGE.has(f.id)).flatMap((f) => {
    const model = FOOD_MODELS[f.id];
    return model ? [[f.id, model] as const] : [];
  }),
);
const used = new Set(modelOf.values());
const urls = Object.fromEntries(Object.entries(MODEL_URLS).filter(([name]) => used.has(name)));

const browser = await chromium.launch({
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage();
// Nothing leaves the machine: the page, three.js and the models are answered from the disk
await page.route("**/*", async (route) => {
  const { pathname } = new URL(route.request().url());
  if (pathname === "/") return route.fulfill({ contentType: "text/html", body: PAGE });
  if (pathname === "/render.js")
    return route.fulfill({ contentType: "text/javascript", body: RENDER });
  const file = pathname.startsWith("/three/")
    ? join(root, "node_modules", pathname)
    : join(root, "public", pathname);
  return route.fulfill({ path: file, contentType: TYPES[extname(file)] });
});
await page.goto("http://food-images.localhost/");
await page.waitForFunction("window.renderFoods");
const rendered: unknown = await page.evaluate(
  `window.renderFoods(${JSON.stringify(urls)}, ${SIZE})`,
);
await browser.close();

mkdirSync(outDir, { recursive: true });
for (const file of readdirSync(outDir)) {
  if (file.endsWith(".webp")) rmSync(join(outDir, file));
}
const images = new Map<string, string>();
let bytes = 0;
for (const [name, dataUrl] of Object.entries(rendered ?? {}).sort(([a], [b]) => (a < b ? -1 : 1))) {
  const match = /^data:image\/webp;base64,(.+)$/.exec(String(dataUrl));
  if (!match?.[1]) throw new Error(`${name}: o browser não devolveu um WebP.`);
  const webp = Buffer.from(match[1], "base64");
  const hash = createHash("sha256").update(webp).digest("hex").slice(0, 10);
  const fileName = `${name}.${hash}.webp`;
  writeFileSync(join(outDir, fileName), webp);
  images.set(name, `/food-images/${fileName}`);
  bytes += webp.length;
}

const q = (s: string) => JSON.stringify(s);
// Unquoted keys when quotes are not needed (as Prettier writes them)
const key = (s: string) => (/^[A-Za-z_$][\w$]*$/.test(s) ? s : q(s));
const lines = [...modelOf].map(([id, model]) => {
  const url = images.get(model);
  if (!url) throw new Error(`${id}: falta a imagem de ${model}.`);
  return `  ${key(id)}: ${q(url)},`;
});
writeFileSync(
  join(root, "src", "content", "food-images.generated.ts"),
  `// Gerado por scripts/assets/render-food-images.ts. Não editar à mão.
// Imagens das peças do Kenney Food Kit (CC0), ver public/models/LICENSE-kenney.txt.

/** Alimento → imagem parada da sua peça. Quem não está aqui não tem uma peça que o mostre. */
export const FOOD_IMAGES: Readonly<Record<string, string>> = {
${lines.join("\n")}
};
`,
);
console.log(
  `render-food-images ok: ${images.size} imagens, ${(bytes / 1024).toFixed(0)} KB no total, para ${modelOf.size} alimentos`,
);
