// La web en otros idiomas. construir.mjs hace las páginas en español, como siempre, y aquí se saca de cada una su copia en cada idioma:
// `docs/ca/garaje.html`, `docs/pl/garaje.html`… con sus textos cambiados por los de `idiomas/<idioma>.json` (español → traducido).
//
// Un texto es lo que hay entre dos etiquetas de bloque, con sus negritas y enlaces dentro. Lo que no tiene traducción se queda en español y
// construir.mjs lo avisa. Para sacar lo que falta: `node construir.mjs --faltan` escribe `idiomas/faltan-<idioma>.json`.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

/** `sobre`: el idioma del que salen los textos que este no lleva. */
export const IDIOMAS_WEB = [
  { id: "es", lang: "es", nombre: "Español" },
  { id: "can", lang: "es-IC", nombre: "Canario", sobre: "es" },
  { id: "ca", lang: "ca", nombre: "Català" },
  { id: "val", lang: "ca-ES-valencia", nombre: "Valencià", sobre: "ca" },
  { id: "mll", lang: "ca-ES", nombre: "Mallorquí", sobre: "ca" },
  { id: "gl", lang: "gl", nombre: "Galego" },
  { id: "eu", lang: "eu", nombre: "Euskara" },
  { id: "pt", lang: "pt-PT", nombre: "Português" },
  { id: "pl", lang: "pl", nombre: "Polski" },
  { id: "en", lang: "en", nombre: "English" },
];
const OTROS = IDIOMAS_WEB.filter((i) => i.id !== "es");

// Las fechas («3 de enero de 2027 · 6:13») se traducen con esta regla, para que un vídeo apuntado solo salga bien en todos los idiomas.
const MES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const MESES_EN = {
  ca: "gener febrer març abril maig juny juliol agost setembre octubre novembre desembre",
  gl: "xaneiro febreiro marzo abril maio xuño xullo agosto setembro outubro novembro decembro",
  pt: "janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro",
  pl: "stycznia lutego marca kwietnia maja czerwca lipca sierpnia września października listopada grudnia",
  eu: "urtarrilaren otsailaren martxoaren apirilaren maiatzaren ekainaren uztailaren abuztuaren irailaren urriaren azaroaren abenduaren",
  en: "January February March April May June July August September October November December",
};
export function fechaEn(idioma, texto) {
  const m = /^(\d{1,2}) de (\p{L}+) de (\d{4})( · [\d:]+)?$/u.exec(texto), n = m ? MES.indexOf(m[2]) : -1, meses = MESES_EN[idioma]?.split(" ");
  if (n < 0 || !meses) return undefined;
  const [, d, , a, resto = ""] = m, mes = meses[n];
  const fecha = idioma === "en" || idioma === "pl" ? `${d} ${mes} ${a}`
    : idioma === "eu" ? `${a}${/[1-9]$/.test(a) ? "ko" : "eko"} ${mes} ${d}${/^(11|31)$/.test(d) ? "" : "a"}`
    : `${d} ${idioma === "ca" && /^[ao]/.test(mes) ? "d'" : "de "}${mes} de ${a}`;
  return fecha + resto;
}

const EN_LINEA = "a|b|strong|em|i|br|span|code|small|kbd|abbr|time";
const TROZO = /(<!--[\s\S]*?-->|<(?:script|style|svg)\b[\s\S]*?<\/(?:script|style|svg)>|<[^>]+>)/i;
const esEnLinea = (x) => new RegExp(`^</?(?:${EN_LINEA})(?:\\s[^>]*)?/?>$`, "i").test(x);
const ATRIBUTO = /\s(alt|title|aria-label|placeholder|data-titulo)="([^"]*)"/g;
const conLetras = (s) => /\p{L}{2,}/u.test(s.replace(/<[^>]+>/g, "").replace(/&\w+;/g, " "));

/** Quita las etiquetas que envuelven el texto entero («<a href=…>Garaje</a>»): se traduce lo de dentro. Devuelve [antes, texto, después]. */
function pelar(s) {
  let antes = "", despues = "";
  for (;;) {
    const e = /^\s+/.exec(s)?.[0] ?? "", f = /\s+$/.exec(s.slice(e.length))?.[0] ?? "";
    antes += e; despues = f + despues; s = s.slice(e.length, s.length - f.length);
    const m = /^<(\w+)(?:\s[^>]*)?>/.exec(s), cierre = m && `</${m[1]}>`;
    if (!m || !s.endsWith(cierre)) {
      const suelta = /^(?:<br\s*\/?>|<\/\w+>|<(\w+)(?:\s[^>]*)?><\/\1>|[·•|]|&(?:middot|uarr|rarr|nbsp);)\s*/.exec(s);
      if (suelta && suelta[0].length < s.length) { antes += suelta[0]; s = s.slice(suelta[0].length); continue; }
      return [antes, s, despues];
    }
    // ¿La que abre al principio es la que cierra al final?
    let hondo = 0, solo = true;
    for (const t of s.matchAll(new RegExp(`</?${m[1]}(?:\\s[^>]*)?>`, "g"))) { hondo += t[0][1] === "/" ? -1 : 1; if (!hondo && t.index + t[0].length < s.length) { solo = false; break; } }
    if (!solo) return [antes, s, despues];
    antes += m[0]; despues = cierre + despues; s = s.slice(m[0].length, s.length - cierre.length);
  }
}

/** Las piezas de primer nivel de un texto: etiquetas enteras y lo que hay entre ellas. */
function piezas(s) {
  const out = []; let hondo = 0, desde = 0;
  for (const m of s.matchAll(/<(\/?)(\w+)(?:\s[^>]*)?>/g)) {
    if (/^br$/i.test(m[2])) continue;
    if (!m[1]) { if (!hondo++) { out.push(s.slice(desde, m.index)); desde = m.index; } }
    else if (!--hondo) { out.push(s.slice(desde, m.index + m[0].length)); desde = m.index + m[0].length; }
  }
  return [...out, s.slice(desde)].filter(Boolean);
}
/** Un texto, o cada una de sus piezas si solo son etiquetas seguidas, sin nada escrito entre medias («<b>Eventos</b><span>Quién va…</span>»). */
function traducir(junto, cambiar) {
  if (!conLetras(junto)) return junto;
  const [antes, s, despues] = pelar(junto);
  if (!conLetras(s)) return junto;
  const p = piezas(s);
  if (p.length > 1 && !p.some((y) => !y.startsWith("<") && conLetras(y))) return antes + p.map((y) => traducir(y, cambiar)).join("") + despues;
  return antes + cambiar(s) + despues;
}

/** Pasa cada texto de una página por `cambiar`. */
export function recorrer(html, cambiar) {
  const trozos = html.split(TROZO);
  let salida = "", junto = "";
  const soltar = () => {
    salida += traducir(junto, cambiar); junto = "";
  };
  for (const [i, x] of trozos.entries()) {
    if (i % 2 === 0) { junto += x; continue; }
    const conAtributos = x.startsWith("<!--") || /^<(script|style)/i.test(x) ? x : x.replace(ATRIBUTO, (todo, n, v) => (conLetras(v) ? ` ${n}="${cambiar(v)}"` : todo))
      .replace(/^(<meta (?:name="description"|property="og:(?:title|description)") content=")([^"]*)/, (_, a, v) => a + cambiar(v));
    if (esEnLinea(x) && !/^<title/i.test(x)) { junto += conAtributos; continue; }
    soltar(); salida += conAtributos;
  }
  soltar();
  return salida;
}

export const GLOBO = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4.2" ry="9.5"/><path d="M2.5 12h19M4.3 7h15.4M4.3 17h15.4"/></svg>';
/** Dirección de una página en un idioma, vista desde otra página. */
const direccion = (desde, idioma, ruta, deQue) => "../".repeat(ruta.split("/").length - 1 + (desde === "es" ? 0 : 1)) + (idioma === "es" ? "" : `${idioma}/`) + (deQue ?? ruta);
/** El planetita de la cabecera, con la misma página en cada idioma. Un `details`: funciona sin JavaScript y no guarda nada. */
export const selector = (puesto, ruta) => {
  const p = IDIOMAS_WEB.find((i) => i.id === puesto);
  return `<details class="idiomas"><summary aria-label="Idioma / Language: ${p.nombre}">${GLOBO}<span>${p.nombre}</span></summary><ul>${IDIOMAS_WEB.map((i) =>
    `<li><a href="${direccion(puesto, i.id, ruta)}" lang="${i.lang}" hreflang="${i.lang}"${i.id === puesto ? ' aria-current="true"' : ""}>${i.nombre}</a></li>`).join("")}</ul></details>`;
};
const alternativas = (dominio, ruta) => [...IDIOMAS_WEB.map((i) => `<link rel="alternate" hreflang="${i.lang}" href="https://${dominio}/${i.id === "es" ? "" : `${i.id}/`}${ruta}">`), `<link rel="alternate" hreflang="x-default" href="https://${dominio}/${ruta}">`].join("\n");

const LEGALES = ["aviso-legal.html", "privacidad.html", "privacidad-garaje.html", "cookies.html"];
const PREVALECE = "Esta página es una traducción. Si algo no coincide, vale la versión en español.";

/** Pone el selector en las páginas españolas y escribe las de los demás idiomas. Devuelve lo que no tiene traducción, por idioma. */
export function escribirIdiomas({ aqui, salida, paginas, dominio, soloSacar = false }) {
  const leer = (id) => { const f = join(aqui, "idiomas", `${id}.json`); return existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : {}; };
  const suyos = Object.fromEntries(OTROS.map((i) => [i.id, leer(i.id)]));
  const faltan = Object.fromEntries(OTROS.map((i) => [i.id, new Set()]));
  const escritas = [];
  for (const [ruta, html] of paginas) {
    const enCabeza = (h, id) => h.replace("</head>", `${alternativas(dominio, ruta)}\n</head>`).replace("<!--idiomas-->", () => selector(id, ruta));
    if (!soloSacar) writeFileSync(join(salida, ruta), enCabeza(html, "es"), "utf8");
    for (const i of OTROS) {
      const base = i.sobre && i.sobre !== "es" ? suyos[i.sobre] : {};
      const una = (s) => {
        const clave = s.replace(/\s+/g, " ");
        const v = suyos[i.id][clave] ?? base[clave] ?? fechaEn(i.sobre && i.sobre !== "es" ? i.sobre : i.id, clave);
        if (v === undefined) { if (!i.sobre) faltan[i.id].add(clave); return s; }
        return v;
      };
      let h = LEGALES.includes(ruta) ? html.replace(/(<\/h1>)/, `$1\n<p class="nota">${PREVALECE}</p>`) : html;
      h = recorrer(h, una).replace('<html lang="es">', `<html lang="${i.lang}">`);
      if (soloSacar) continue;
      // Un nivel más adentro: los archivos (css, img, js, fuentes, p/…) se comparten y las páginas son las de su idioma.
      h = h.replace(/\b(href|src|poster|data-marco)="([^"#]*?)((?:css|img|js|fuentes|video|videos|p)\/[^"]*)"/g, (todo, a, r, x) => (/^(?:\.\.\/)*$/.test(r) ? `${a}="../${r}${x}"` : todo))
        .replace(/url\((['"]?)((?:\.\.\/)*)(img\/)/g, "url($1../$2$3");
      const destino = join(salida, i.id, ruta);
      mkdirSync(dirname(destino), { recursive: true });
      const final = enCabeza(h, i.id);
      writeFileSync(destino, final, "utf8");
      escritas.push([`${i.id}/${ruta}`, final]);
    }
  }
  return { faltan, escritas };
}
