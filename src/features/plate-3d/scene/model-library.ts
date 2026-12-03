import {
  Box3,
  Group,
  Mesh,
  Texture,
  TextureLoader,
  Vector3,
  type Material,
  type Object3D,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

/** Max height of a model, in footprint radii (so a bottle doesn't become a tower on the plate). */
const MAX_HEIGHT = 1.8;

/**
 * The food models (.glb), each downloaded once per plate. They are normalized: footprint radius 1,
 * base at y = 0 and centered on the origin, so the scene only has to place them and scale by the
 * piece's radius. `dispose()` frees geometries, materials and textures on the way out.
 */
export class ModelLibrary {
  private readonly loader = new GLTFLoader();
  private readonly cache = new Map<string, Promise<Object3D>>();
  private readonly loaded = new Set<Object3D>();
  private disposed = false;

  constructor() {
    // In Chrome, GLTFLoader reads textures with fetch(blob:), which the CSP (connect-src 'self')
    // blocks; with TextureLoader they load via <img> (img-src already allows blob:), as in Safari.
    this.loader.register((parser) => {
      parser.textureLoader = new TextureLoader(parser.options.manager);
      return { name: "pp_image_textures" };
    });
  }

  load(url: string): Promise<Object3D> {
    let promise = this.cache.get(url);
    if (!promise) {
      promise = this.loader.loadAsync(url).then((gltf) => {
        const model = normalize(gltf.scene);
        if (this.disposed) disposeObject(model);
        else this.loaded.add(model);
        return model;
      });
      this.cache.set(url, promise);
    }
    return promise;
  }

  dispose(): void {
    this.disposed = true;
    for (const model of this.loaded) disposeObject(model);
    this.loaded.clear();
    this.cache.clear();
  }
}

function normalize(scene: Object3D): Object3D {
  const box = new Box3().setFromObject(scene);
  const size = box.getSize(new Vector3());
  const center = box.getCenter(new Vector3());
  const footprint = Math.max(size.x, size.z) / 2 || 1;
  let scale = 1 / footprint;
  if (size.y * scale > MAX_HEIGHT) scale = MAX_HEIGHT / size.y;
  scene.position.set(-center.x, -box.min.y, -center.z);
  const wrapper = new Group();
  wrapper.add(scene);
  wrapper.scale.setScalar(scale);
  return wrapper;
}

/** Frees what is on the GPU (geometry, materials and each material's textures). */
export function disposeObject(root: Object3D): void {
  root.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    node.geometry.dispose();
    const materials: Material[] = Array.isArray(node.material) ? node.material : [node.material];
    for (const material of materials) {
      for (const value of Object.values(material)) {
        if (value instanceof Texture) value.dispose();
      }
      material.dispose();
    }
  });
}
