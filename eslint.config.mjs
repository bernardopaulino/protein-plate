import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";
import { defineConfig, globalIgnores } from "eslint/config";

/**
 * Camadas de src/ (docs/arquitetura.md): cada uma diz o que não pode importar. Cada ficheiro só
 * pode ter uma regra no-restricted-imports (a última substitui as outras), por isso cada camada
 * junta a sua lista à regra do three.
 */
const ARCH = "Quebra as camadas de src/ (ver docs/arquitetura.md).";
const UI = ["@/features/*", "@/components/*", "@/app/*"];

// O three só chega pelo chunk lazy (src/features/plate-3d/lazy-plate.tsx): importá-lo noutro sítio
// metia-o no JavaScript da página (e nos prefetches dos links para ela)
const THREE = [
  {
    group: ["three", "three/*", "@react-three/*"],
    message: "O three só se importa em src/features/plate-3d/plate-3d.tsx e scene/.",
  },
  {
    group: ["**/scene/plate-scene", "**/scene/model-library", "**/plate-3d/plate-3d", "./plate-3d"],
    message: "Usa o LazyPlate3D (lazy-plate.tsx): o chunk do three só se pede quando deve.",
  },
];
const THREE_FILES = ["src/features/plate-3d/plate-3d.tsx", "src/features/plate-3d/scene/**"];

// As regras das camadas só veem o "@/": um import relativo que sai da camada (../../x, ou ../server
// a partir de um ficheiro no topo de uma camada) passava por baixo delas
const RELATIVE = {
  regex: String.raw`^(\.\./)+(\.\./|(app|features|components|server|content|domain|lib|i18n|messages)(/|$))`,
  message: 'Entre camadas importa-se por "@/" (as regras das camadas só veem o alias).',
};

function layer(files, forbidden, { three = true, ignores = [] } = {}) {
  return {
    files,
    ignores,
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: [RELATIVE, ...forbidden, ...(three ? THREE : [])] },
      ],
    },
  };
}

const SERVER = { group: ["@/server/*"], message: ARCH };
// As features só chegam ao servidor pelas Server Actions
const SERVER_EXCEPT_ACTIONS = { regex: "^@/server/(?!actions/)", message: ARCH };
// Uma feature não importa outra (o que serve duas sobe para components/). A exceção é o 3D, pelas
// suas entradas públicas: o resto do plate-3d puxava o three para fora do chunk lazy
const OTHER_FEATURES = {
  regex: "^@/features/(?!plate-3d/(lazy-plate|food-3d|day-plate|support|view)$)",
  message:
    "Uma feature não importa outra: o que serve duas sobe para components/ (ver docs/arquitetura.md).",
};

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  prettier,
  {
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
      "no-console": ["error", { allow: ["warn", "error", "log"] }],
    },
  },
  // A regra do three em tudo o que não tem camada própria (app/, i18n/)
  layer(["src/**/*.{ts,tsx}"], []),
  layer(
    ["src/domain/**/*.ts"],
    [
      {
        group: [
          ...UI,
          "@/server/*",
          "@/content/*",
          "@/lib/*",
          "@/i18n/*",
          "next/*",
          "react",
          "node:*",
        ],
        message: "O domínio é puro: sem I/O, sem React nem Next e sem outras camadas.",
      },
    ],
    // os testes usam o catálogo real
    { ignores: ["src/domain/**/*.test.ts"] },
  ),
  layer(["src/content/**/*.ts"], [SERVER, { group: UI, message: ARCH }]),
  layer(["src/lib/**/*.ts"], [SERVER, { group: [...UI, "@/content/*"], message: ARCH }]),
  layer(
    ["src/components/**/*.{ts,tsx}"],
    [SERVER, { group: ["@/features/*", "@/app/*"], message: ARCH }],
  ),
  layer(
    ["src/features/**/*.{ts,tsx}"],
    [SERVER_EXCEPT_ACTIONS, OTHER_FEATURES, { group: ["@/app/*"], message: ARCH }],
    {
      ignores: THREE_FILES,
    },
  ),
  layer(THREE_FILES, [SERVER_EXCEPT_ACTIONS, { group: ["@/app/*"], message: ARCH }], {
    three: false,
  }),
  layer(["src/server/**/*.ts"], [{ group: UI, message: ARCH }]),
  // O backoffice (outro Worker, sem Next) só reutiliza o domínio e o catálogo gerado
  {
    files: ["admin/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: String.raw`^@/(?!domain/|content/)`,
              message:
                "O backoffice só importa src/domain/ e src/content/ (ver docs/backoffice.md).",
            },
            {
              regex: String.raw`^(\.\./){2,}src/`,
              message: "A app importa-se por @/ (@/domain/…, @/content/…).",
            },
          ],
        },
      ],
    },
  },
  globalIgnores([
    ".next/**",
    ".claude/**",
    ".open-next/**",
    ".wrangler/**",
    "coverage/**",
    "playwright-report/**",
    "test-results/**",
    "next-env.d.ts",
    "cloudflare-env.d.ts",
    "src/content/foods.generated.ts",
    // O backoffice: os tipos gerados pelo wrangler e a pasta do wrangler dev
    "admin/cloudflare-env.d.ts",
    "admin/.wrangler/**",
  ]),
]);
