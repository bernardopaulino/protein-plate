/**
 * Validates content/foods/*.json with Zod: required fields, unique ids, protein 0–90 g,
 * portions 5–500 g, one default portion, ultra-processed foods only among the exceptions. TODO
 * markers (values not yet confirmed against the TCA) only pass with --allow-todo (development and
 * staging); production does not allow them.
 */
import { loadCatalog } from "./catalog";

const allowTodo = process.argv.includes("--allow-todo");
const catalog = loadCatalog({ allowTodo });

if (catalog.issues.length > 0) {
  console.error(`content:check falhou (${catalog.issues.length} problemas):`);
  for (const issue of catalog.issues) console.error(`  - ${issue.path}: ${issue.message}`);
  process.exit(1);
}

const todo = catalog.foods.filter((f) => f.tcaCode === "TODO").length;
console.log(
  `content:check ok: ${catalog.foods.length} alimentos, FOOD_DATA_VERSION ${catalog.foodDataVersion}` +
    (todo > 0 ? ` (${todo} por confirmar na TCA)` : ""),
);
