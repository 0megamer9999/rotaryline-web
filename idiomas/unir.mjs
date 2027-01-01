// Une idiomas/nuevo-<idioma>.json a idiomas/<idioma>.json (lo nuevo manda).  node idiomas/unir.mjs <idioma>
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const AQUI = dirname(fileURLToPath(import.meta.url)), i = process.argv[2], lee = (f) => JSON.parse(readFileSync(join(AQUI, f), "utf8").replace(/^\uFEFF/, ""));
const nuevo = lee(`nuevo-${i}.json`);
writeFileSync(join(AQUI, `${i}.json`), JSON.stringify({ ...lee(`${i}.json`), ...nuevo }, null, 1) + "\n", "utf8");
console.log(`${i}: ${Object.keys(nuevo).length} textos unidos`);
