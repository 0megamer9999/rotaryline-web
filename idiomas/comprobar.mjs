// Qué no cuadra en idiomas/<idioma>.json:  node idiomas/comprobar.mjs <idioma>
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const AQUI = dirname(fileURLToPath(import.meta.url)), i = process.argv[2];
const suyos = JSON.parse(readFileSync(join(AQUI, `${i}.json`), "utf8")), lista = join(AQUI, `faltan-${i}.json`);
const mal = [];
const etiquetas = (s) => (s.match(/<[^>]+>/g) ?? []).sort().join(" "), cifras = (s) => (s.replace(/<[^>]+>/g, "").match(/\d+/g) ?? []).sort().join(" ");
for (const [es, v] of Object.entries(suyos)) {
  if (typeof v !== "string" || !v.trim()) { mal.push(`vacía: ${es}`); continue; }
  if (etiquetas(es) !== etiquetas(v)) mal.push(`etiquetas distintas:\n  ${es}\n  ${v}`);
  if (cifras(es) !== cifras(v)) mal.push(`cifras distintas:\n  ${es}\n  ${v}`);
}
const faltan = existsSync(lista) ? JSON.parse(readFileSync(lista, "utf8")).filter((x) => !(x in suyos)) : [];
for (const x of faltan) mal.push(`sin traducir: ${x}`);
console.log(`${Object.keys(suyos).length} textos; ${mal.length} avisos`); console.log(mal.slice(0, 60).join("\n"));
if (mal.length) process.exitCode = 1;