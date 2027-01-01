// Genera la web estática a partir de datos/*.json y plantillas/*.html. Sin dependencias: solo Node (>= 18).
//   node construir.mjs             -> vista/  (para revisarla: solo en español; se abre con doble clic en vista/index.html)
//   node construir.mjs --publicar  -> docs/   (la que se sube, con sus diez idiomas; borra y rehace docs/)
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { escribirIdiomas, GLOBO } from "./idiomas.mjs";

const AQUI = dirname(fileURLToPath(import.meta.url));
const PUBLICAR = process.argv.includes("--publicar");
const DIR_SALIDA = PUBLICAR ? "docs" : "vista";
const SALIDA = join(AQUI, DIR_SALIDA);
const leerJson = (n) => JSON.parse(readFileSync(join(AQUI, "datos", `${n}.json`), "utf8"));
const _plantillas = new Map();
const plantilla = (n) => _plantillas.get(n) ?? _plantillas.set(n, readFileSync(join(AQUI, "plantillas", `${n}.html`), "utf8")).get(n);

const club = leerJson("club"), gente = leerJson("miembros"), coches = leerJson("coches"), tutoriales = leerJson("tutoriales");
const eventos = leerJson("eventos").sort((a, b) => a.fecha.localeCompare(b.fecha));
const HOY = new Date().toISOString().slice(0, 10);
// Un vídeo «pendiente» está programado: mirar-videos.mjs le quita la marca cuando YouTube lo publica.
const videos = leerJson("videos").filter((v) => !v.pendiente && v.fecha <= HOY).sort((a, b) => b.fecha.localeCompare(a.fecha));

// ---------------------------------------------------------------- utilidades
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** El «&» de Rotary&Line es lo único rojo dentro de un texto. */
const conMarca = (s) => esc(s).replace(/Rotary&amp;Line/g, 'Rotary<span class="et">&amp;</span>Line');
const parrafos = (lista) => lista.map((p) => `<p>${esc(p)}</p>`).join("\n");
const rellenar = (texto, valores, origen) => texto.replace(/\{\{(\w+)\}\}/g, (_, k) => {
  if (!(k in valores)) throw new Error(`Falta el valor «${k}» en la plantilla ${origen}`);
  return valores[k];
});
const usar = (nombre, valores = {}) => rellenar(plantilla(nombre), valores, nombre);
/** <!--si:nombre-->…<!--/si:nombre-->: el trozo solo se queda si hay algo que enseñar. */
const quitar = (html, vacias) => html.replace(/<!--si:([\w-]+)-->([\s\S]*?)<!--\/si:\1-->\n?/g, (_, n, dentro) => (vacias.includes(n) ? "" : dentro));

/** Ancho y alto de un .webp de estatico/, para que la página no salte al cargar. */
const _medidas = new Map();
function medidas(ruta) {
  if (_medidas.has(ruta)) return _medidas.get(ruta);
  const b = readFileSync(join(AQUI, "estatico", ruta)), tipo = b.toString("latin1", 12, 16);
  const m = tipo === "VP8X" ? [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1]
    : tipo === "VP8L" ? [(b.readUInt32LE(21) & 0x3fff) + 1, ((b.readUInt32LE(21) >> 14) & 0x3fff) + 1]
    : [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  _medidas.set(ruta, m);
  return m;
}
const imagen = (raiz, ruta, alt, { enfoque, prisa = false, clase = "" } = {}) => {
  const [w, h] = medidas(ruta);
  return `<img src="${raiz}${esc(ruta)}" alt="${esc(alt)}" width="${w}" height="${h}"${clase ? ` class="${clase}"` : ""}${enfoque ? ` style="object-position:${esc(enfoque)}"` : ""}${prisa ? ' fetchpriority="high"' : ' loading="lazy"'}>`;
};

/** Una imagen pequeña que al pulsarla se abre grande (sin JavaScript, se abre el archivo). */
const ampliable = (raiz, ruta, alt, clase = "mini") => `<a class="${clase}" href="${raiz}${esc(ruta)}" data-ampliar>${imagen(raiz, ruta, alt)}</a>`;

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const partir = (f) => f.split("-").map(Number);
const fechaTexto = (f) => { const [a, m, d] = partir(f); return `${d} de ${MESES[m - 1]} de ${a}`; };

// ---------------------------------------------------------------- personas y coches
const cocheDe = (id) => coches.find((c) => c.id === id);
const personaDe = (id) => gente.find((p) => p.id === id);
const nombreCoche = (c) => `${c.marca} ${c.modelo}`;
const susCoches = (p) => p.coches.map(cocheDe).filter(Boolean);
const juntar = (l) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} y ${l.at(-1)}` : l[0] ?? "");
const dato = (c, campo) => { const f = c.ficha.find((x) => x.campo === campo); return typeof f?.valor === "string" ? f.valor : ""; };
/** «Mazda RX-8 de 2006 · 149.200 km» */
function rotuloCoche(c) {
  const ano = /\d{4}/.exec(dato(c, "Año"))?.[0], km = dato(c, "Kilómetros");
  return [nombreCoche(c) + (ano ? ` de ${ano}` : ""), km && (/aprox/.test(km) ? `unos ${km.split(",")[0]} km` : `${km} km`)].filter(Boolean).join(" · ");
}
/** La firma de motor: un círculo por cilindro, que se enciende en su orden de encendido, o un rotor girando por cámara. */
const NUMEROS = ["", "un", "dos", "tres", "cuatro", "cinco", "seis", "siete"];
const ORDEN = { 3: [1, 2, 3], 4: [1, 3, 4, 2], 6: [1, 5, 3, 6, 2, 4] };
/** Cámara de verdad: epitrocoide con R/e = 7, como la del 13B; el rotor gira sobre su centro un tercio de lo que gira el eje. */
function camara(x, y, R, fase) {
  const e = R / 7, n2 = (v) => v.toFixed(2);
  const caja = Array.from({ length: 73 }, (_, k) => { const a = (k / 72) * 2 * Math.PI; return `${n2(x + R * Math.cos(a) + e * Math.cos(3 * a))} ${n2(y + R * Math.sin(a) + e * Math.sin(3 * a))}`; }).join("L");
  const v = [0, 1, 2].map((k) => `${n2(R * .985 * Math.cos((k * 2 * Math.PI) / 3))} ${n2(R * .985 * Math.sin((k * 2 * Math.PI) / 3))}`), r = n2(R * 2.25);
  return `<path d="M${caja}Z"/><g transform="translate(${x} ${y})"><g class="eje" style="--fase:${fase}"><g transform="translate(${n2(e)} 0)"><g class="rotor" style="--fase:${fase}"><path class="macizo" d="M${v[0]}A${r} ${r} 0 0 1 ${v[1]}A${r} ${r} 0 0 1 ${v[2]}A${r} ${r} 0 0 1 ${v[0]}Z"/><circle class="hueco" r="${n2(R * .3)}"/></g></g></g></g>`;
}
function firma(c) {
  if (!c?.cilindros) return "";
  const rotor = String(c.cilindros).endsWith("r"), n = parseInt(c.cilindros, 10), paso = rotor ? 30 : 24;
  const dibujo = Array.from({ length: n }, (_, i) => {
    const x = (rotor ? 14 : 12) + i * paso;
    return rotor ? camara(x, 12, 11, i / 2) : `<circle cx="${x}" cy="12" r="9.5"/><circle class="chispa" cx="${x}" cy="12" r="6" style="--fase:${(ORDEN[n].indexOf(i + 1) / n).toFixed(3)}"/>`;
  }).join("");
  // el rayo: microhíbrido
  const rayo = c.microhibrido ? `<path class="rayo" d="M${n * paso + 11} 1.5L${n * paso + 3} 13.5h6l-2 9 8.5-12.5h-6.2z"/>` : "";
  const w = (rotor ? n * paso - 2 : n * paso) + (rayo ? 18 : 0);
  return `<svg class="firma" viewBox="0 0 ${w} 24" width="${w}" height="24" role="img" aria-label="Motor de ${NUMEROS[n]} ${rotor ? "rotores" : "cilindros en línea"}${rayo ? ", microhíbrido" : ""}">${dibujo}${rayo}</svg>`;
}
/** Los dos motores del nombre, en la portada: dos rotores y seis cilindros con sus pistones (1-5-3-6-2-4). */
const motorRotativo = `<svg class="motor" viewBox="0 0 124 60" role="img" aria-label="Motor rotativo de dos rotores, girando">${camara(31, 30, 25, 0)}${camara(93, 30, 25, .5)}</svg>`;
const motorEnLinea = `<svg class="motor" viewBox="0 0 150 60" role="img" aria-label="Motor de seis cilindros en línea, con los pistones subiendo y bajando">${[0, 1, 2, 3, 4, 5].map((i) => { const x = 3 + i * 24.6, f = (ORDEN[6].indexOf(i + 1) / 6).toFixed(3); return `<g style="--fase:${f}"><rect class="explosion" x="${x + 1}" y="5" width="19" height="24"/><g class="piston"><path class="macizo" d="M${x + 1.6} 9h17.8v14h-17.8z"/><path class="aros" d="M${x + 1.6} 12.4h17.8M${x + 1.6} 15.6h17.8"/><path class="biela" d="M${x + 10.5} 23v12"/></g><path d="M${x} 57V4h21v53"/></g>`; }).join("")}</svg>`;

// ---------------------------------------------------------------- piezas comunes
const NOMBRE_RED = { youtube: "YouTube", instagram: "Instagram", tiktok: "TikTok" };
const LEGALES = { "aviso-legal": "Aviso legal", privacidad: "Privacidad", cookies: "Cookies" };

function menuHtml(raiz, actual) {
  return club.menu.map((m) => {
    const aqui = m.pagina === actual ? ' aria-current="page"' : "";
    const href = `${raiz}${m.pagina}.html${m.ancla ? `#${m.ancla}` : ""}`;
    if (!m.desplegable) return `<li><a href="${href}"${aqui}>${esc(m.texto)}</a></li>`;
    const partes = m.desplegable === "club"
      ? [["index.html#quienes-somos", "Quiénes somos", ""], ["index.html#filosofia", "Nuestra filosofía", ""], ...gente.map((p) => [`gente/${p.id}.html`, p.nombre, juntar(susCoches(p).map(nombreCoche))])]
      : [["garaje.html#por-que", "Por qué existe", ""], ["garaje.html#que-trae", "Qué trae", ""], ["garaje.html#instalar", "Cómo instalarlo", ""], ["tutoriales.html", "Tutoriales", ""]];
    return `<li class="con-sub"><a href="${href}"${aqui}>${esc(m.texto)}</a><button class="abre-sub" type="button" aria-expanded="false" aria-label="Mostrar ${esc(m.texto)}"><svg viewBox="0 0 12 8" width="12" height="8" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M1 1.5l5 5 5-5"/></svg></button>
<ul class="submenu">${partes.map(([h, a, b]) => `<li><a href="${raiz}${h}">${esc(a)}${b ? ` <span>${esc(b)}</span>` : ""}</a></li>`).join("")}</ul></li>`;
  }).join("\n");
}

// Sale del contenido, no de la hora: sin cambios de diseño, la web generada es idéntica y no hay nada que publicar.
const VERSION = createHash("sha256").update(["css/estilos.css", "js/sitio.js"].map((f) => readFileSync(join(AQUI, "estatico", f), "utf8").replace(/\r/g, "")).join("")).digest("hex").slice(0, 8);
const escritas = [];
function pagina({ ruta, clave = "", titulo, descripcion = club.descripcion, og = "club", contenido, raiz = "", cuerpo = "" }) {
  const completo = titulo === club.nombre ? `${club.nombre}, siete amigos y ocho coches` : `${titulo} · ${club.nombre}`;
  const html = rellenar(plantilla("base"), {
    titulo: esc(completo), descripcion: esc(descripcion), raiz, version: VERSION, contenido, cuerpo,
    og_imagen: `https://${club.dominio}/img/og/${og}.jpg`,
    menu: menuHtml(raiz, clave),
    menu_pie: club.menu.map((m) => `<li><a href="${raiz}${m.pagina}.html${m.ancla ? `#${m.ancla}` : ""}">${esc(m.texto)}</a></li>`).join("\n"),
    redes_pie: Object.keys(NOMBRE_RED).map((k) => `<li><a href="${esc(club.redes[k].url)}" rel="noopener">${NOMBRE_RED[k]}</a></li>`).join("\n"),
    legal_pie: Object.entries(LEGALES).map(([n, t]) => `<a href="${raiz}${n}.html">${t}</a>`).join(" "),
    correo: esc(club.correo),
  }, "base");
  escribir(ruta, html);
}
function escribir(ruta, html) {
  const destino = join(SALIDA, ruta), limpio = html.replace(/\r\n/g, "\n");
  mkdirSync(dirname(destino), { recursive: true });
  // En la vista de repaso el planetita avisa de que los idiomas vienen después; al publicar lo pone idiomas.mjs.
  const final = PUBLICAR ? limpio : limpio.replace("<!--idiomas-->", `<details class="idiomas"><summary aria-label="Idioma">${GLOBO}<span>Español</span></summary><ul><li class="aviso-vista">Los otros nueve idiomas se traducen cuando des por buenos los textos.</li></ul></details>`);
  writeFileSync(destino, final, "utf8");
  escritas.push([ruta, limpio]);
}

rmSync(SALIDA, { recursive: true, force: true });
mkdirSync(SALIDA, { recursive: true });
cpSync(join(AQUI, "estatico"), SALIDA, { recursive: true });
if (PUBLICAR && existsSync(join(AQUI, "CNAME"))) cpSync(join(AQUI, "CNAME"), join(SALIDA, "CNAME"));
writeFileSync(join(SALIDA, ".nojekyll"), "");

// ---------------------------------------------------------------- vídeos
const enlaceVideo = (v) => `https://youtu.be/${v.id}`;
const pieVideo = (v) => [fechaTexto(v.fecha), v.dura].filter(Boolean).join(" · ");
/** Una ficha de vídeo: fotograma, título y fecha. Lleva a YouTube. */
const fichaVideo = (v, raiz = "") => `<a class="video" href="${enlaceVideo(v)}" rel="noopener">${v.foto ? `<span class="marco">${imagen(raiz, v.foto, v.alt)}</span>` : ""}<b>${esc(v.titulo)}</b><small>${pieVideo(v)}</small></a>`;
const filaVideo = (v) => `<li><a href="${enlaceVideo(v)}" rel="noopener"><b>${esc(v.titulo)}</b><small>${pieVideo(v)}</small></a></li>`;
/** El último, grande: el reproductor de YouTube solo se carga al pulsar. */
const videoGrande = (v) => `<button class="fachada" type="button" data-marco="https://www.youtube-nocookie.com/embed/${esc(v.id)}?autoplay=1&amp;rel=0" data-titulo="${esc(v.titulo)}" aria-label="Ver el vídeo: ${esc(v.titulo)}">${imagen("", v.foto, v.alt, { prisa: true })}<span class="play" aria-hidden="true"><svg viewBox="0 0 24 24" width="30" height="30" fill="currentColor"><path d="M7 4l13 8-13 8z"/></svg></span></button>`;
const ultimo = videos.find((v) => v.foto);

// ---------------------------------------------------------------- eventos
/** Un coche visto desde arriba, mirando a la derecha y centrado en 0,0. */
const cochecito = (color) => `<path class="chapa" fill="${esc(color)}" d="M-4 -1.35Q-4.1 -1.75 -3.5 -1.8L-1 -1.9L2.6 -1.75Q4 -1.6 4.2 -.7V.7Q4 1.6 2.6 1.75L-1 1.9L-3.5 1.8Q-4.1 1.75 -4 1.35Z"/><path class="luna" d="M1.7 -1.35Q2.3 0 1.7 1.35L.7 1.1Q1 0 .7 -1.1ZM-2.9 -1.25L-2.1 -1.05V1.05L-2.9 1.25Z"/><path class="faros" d="M3.35 -1.45l.6 .35v.5M3.35 1.45l.6 -.35v-.5"/><path class="pilotos" d="M-3.95 -1.3v.7M-3.95 1.3v-.7"/>`;
const iconoCoche = (c) => (c.pintura ? `<svg class="cochecito" viewBox="-4.8 -2.4 9.6 4.8" aria-hidden="true">${cochecito(c.pintura)}</svg>` : "");
const vanA = (e) => e.asistentes.map((x) => [personaDe(x.miembro), cocheDe(x.coche)]).filter(([p, c]) => p && c);
/** El circuito, con los coches de los que van. Aquí quedan en fila; sitio.js los pone a rodar. */
function trazado(e) {
  if (!e.trazado?.d) return "";
  const pts = [...e.trazado.d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
  const suyos = vanA(e).map(([, c]) => c).filter((c) => c.pintura), largo = pts.map((p, i) => { const q = pts[(i + 1) % pts.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]); });
  const en = (s) => { let i = 0; while (s > largo[i] && i < pts.length - 1) s -= largo[i++]; const p = pts[i], q = pts[(i + 1) % pts.length], k = s / (largo[i] || 1); return `translate(${(p[0] + (q[0] - p[0]) * k).toFixed(1)} ${(p[1] + (q[1] - p[1]) * k).toFixed(1)}) rotate(${((Math.atan2(q[1] - p[1], q[0] - p[0]) * 180) / Math.PI).toFixed(1)})`; };
  const d = esc(e.trazado.d), total = largo.reduce((a, b) => a + b, 0);
  return `<svg class="trazado" viewBox="${esc(e.trazado.caja)}" fill="none" role="img" aria-label="Trazado del ${esc(e.trazado.nombre)}, con los coches que van dando vueltas"><path class="borde" d="${d}"/><path class="asfalto" d="${d}"/>${suyos.map((c, i) => `<g class="rueda" transform="${en(total * .36 - i * 11)}">${cochecito(c.pintura)}</g>`).join("")}</svg>`;
}
function diasEvento(e) {
  const [a, m, d] = partir(e.fecha), [, m2, d2] = partir(e.fecha_fin ?? e.fecha);
  return { dias: d === d2 && m === m2 ? `${d}` : m === m2 ? `${d}–${d2}` : `${d}`, mes: MESES[m - 1], ano: a };
}
const vigentes = eventos.filter((e) => (e.fecha_fin ?? e.fecha) >= HOY);
const cartel = (e, i) => {
  const { dias, mes, ano } = diasEvento(e), van = vanA(e);
  return `<article class="cartel${i ? "" : " primero"}" data-hasta="${esc(e.fecha_fin ?? e.fecha)}">
<p class="cartel-fecha"><b>${dias}</b> <span>${mes} ${ano}</span></p>
<div class="cartel-texto">
<h2>${esc(e.nombre)}</h2>
<p class="grande">${esc(e.trazado?.nombre ?? e.lugar)}</p>
${e.nota ? `<p>${esc(e.nota)}</p>` : ""}
${e.enlace ? `<p><a href="${esc(e.enlace)}" rel="noopener">La web del evento</a></p>` : ""}
</div>
${trazado(e)}
${van.length ? `<div class="van"><h3>${van.length > 1 ? `Vamos ${NUMEROS[van.length] ?? van.length}` : "Va uno"}</h3><ul>${van.map(([p, c]) => `<li><a href="gente/${p.id}.html">${imagen("", p.foto, "", { enfoque: p.tira })}<b>${esc(p.nombre)}</b><small>${esc(nombreCoche(c))}</small>${iconoCoche(c)}</a></li>`).join("")}</ul></div>` : ""}
${e.trazado?.credito ? `<p class="credito">${esc(e.trazado.credito)}</p>` : ""}
</article>`;
};
/** «Siguiente evento» o «Siguientes eventos», según los que queden; sitio.js lo repasa con la fecha del día. */
const tituloEventos = (n) => [["0", "Eventos"], ["1", "Siguiente evento"], ["2", "Siguientes eventos"]].map(([k, x]) => `<span data-cuantos="${k}"${String(Math.min(n, 2)) === k ? "" : " hidden"}>${x}</span>`).join("");

// ---------------------------------------------------------------- inicio
{
  const sig = vigentes[0];
  pagina({
    ruta: "index.html", clave: "index", titulo: club.nombre,
    contenido: quitar(usar("inicio", {
      mosaico: coches.map((c, i) => { const p = personaDe(c.dueno); return `<a href="gente/${p.id}.html" style="--i:${i}">${imagen("", c.mosaico.foto, `${nombreCoche(c)} de ${p.nombre}`.replace("de El ", "del "), { enfoque: c.mosaico.enfoque, prisa: true })}<span><b>${esc(p.nombre)}</b> ${esc(nombreCoche(c))}</span></a>`; }).join("\n"),
      titulo: conMarca(club.portada.titulo), lema: esc(club.portada.lema), rotativo: motorRotativo, en_linea: motorEnLinea,
      quienes: club.quienes_somos.map((x, i) => `<p${i ? "" : ' class="entradilla"'} data-anim>${conMarca(x)}</p>`).join("\n"),
      video_fondo: esc(club.filosofia_video), cartel_fondo: esc(club.filosofia_video.replace(/\.mp4$/, ".jpg")),
      filosofia: club.filosofia.map((x) => `<div><h3 data-anim>${esc(x.titulo)}</h3>\n${x.parrafos.map((y) => `<p data-anim>${esc(y)}</p>`).join("\n")}</div>`).join("\n"),
      gente_titulo: esc(club.gente_titulo),
      gente: gente.map((m, i) => `<li data-anim style="--i:${i}"><a href="gente/${m.id}.html"><span class="marco">${imagen("", m.foto, m.alt, { enfoque: m.tira })}</span><b>${esc(m.nombre)}</b><small>${esc(juntar(susCoches(m).map(nombreCoche)))}</small>${susCoches(m).every((c) => c.cilindros) ? susCoches(m).map(firma).join("") : ""}${m.corto ? `<span class="corto">${esc(m.corto)}</span>` : ""}</a></li>`).join("\n"),
      video: fichaVideo(ultimo),
      evento: sig ? (() => { const { dias, mes, ano } = diasEvento(sig); return `<a class="prox" href="eventos.html" data-hasta="${esc(sig.fecha_fin ?? sig.fecha)}">${trazado(sig)}<span><b class="prox-fecha">${dias} ${mes}</b><b class="prox-nombre">${esc(sig.nombre)}</b><small>${esc(sig.trazado?.nombre ?? sig.lugar)}, ${ano}. Vamos ${esc(juntar(sig.asistentes.map((x) => personaDe(x.miembro)?.nombre).filter(Boolean)))}.</small></span></a>`; })() : "",
    }), [!sig && "evento"].filter(Boolean)),
  });
}

// ---------------------------------------------------------------- una página por persona
for (const p of gente) {
  const suyos = susCoches(p), raiz = "../";
  const [ancho] = medidas(p.foto);
  // Una foto pequeña no se estira a todo el ancho: va al lado del nombre.
  const alLado = ancho < 1400;
  const fila = (f) => `<div><dt>${esc(f.campo)}</dt><dd>${Array.isArray(f.valor) ? `<ul>${f.valor.map((v) => `<li>${esc(v)}</li>`).join("")}</ul>` : esc(f.valor)}</dd></div>`;
  const conTexto = suyos.filter((c) => c.texto.length), conFicha = suyos.filter((c) => c.ficha.length);
  const fotos = suyos.flatMap((c) => c.fotos).filter((f) => f.archivo !== p.foto);
  const suyosV = videos.filter((v) => v.personas.includes(p.id));
  const van = vigentes.filter((e) => e.asistentes.some((x) => x.miembro === p.id));
  const yo = p.nombre.replace(/^El /, "el ");
  const deQuien = /^el /.test(yo) ? `del ${yo.slice(3)}` : `de ${yo}`;
  const pares = fotos.map((f) => { const [w, h] = medidas(f.archivo); return ampliable(raiz, f.archivo, f.alt, h > w * 1.05 ? "alta" : ""); });
  pagina({
    ruta: `gente/${p.id}.html`, raiz, titulo: p.nombre, og: p.id,
    descripcion: p.cita ? `${p.nombre} y su ${juntar(suyos.map(nombreCoche))}: «${p.cita}»` : `${p.nombre} y ${suyos.length > 1 ? "sus coches" : "su coche"}: ${juntar(suyos.map(nombreCoche))}.`,
    contenido: quitar(usar("persona", {
      clase: alLado ? " al-lado" : "",
      foto: imagen(raiz, p.foto, p.alt, { prisa: true }), foco: esc(p.enfoque), foco_movil: esc(p.tira),
      nombre: esc(p.nombre),
      coches: suyos.map((c) => `<p class="su-coche">${esc(rotuloCoche(c))}${firma(c)}</p>`).join("\n"),
      cita: esc(p.cita),
      foto_cita: p.foto_cita ? imagen(raiz, p.foto_cita.archivo, p.foto_cita.alt) : "",
      texto: esc(p.texto),
      instagram: p.instagram ? `<p><a href="${esc(p.instagram)}" rel="noopener">Su Instagram</a></p>` : "",
      quien: esc(yo),
      cuenta: conTexto.map((c) => parrafos(c.texto)).join("\n"),
      ficha: conFicha.map((c) => `<h2>${esc(nombreCoche(c))}</h2>\n<dl class="ficha">${c.ficha.map(fila).join("\n")}</dl>`).join("\n"),
      titulo_fotos: `Fotos ${esc(deQuien)}`,
      fotos: pares.join("\n"), clase_fotos: fotos.length % 2 ? " impar" : "",
      videos: suyosV.length ? [suyosV.find((v) => v.foto), ...suyosV.filter((v) => v !== suyosV.find((x) => x.foto))].filter(Boolean).slice(0, 4).map((v) => (v.foto ? fichaVideo(v, raiz) : "")).join("\n") : "",
      evento: van.map((e) => `<p class="grande"><a href="${raiz}eventos.html">${esc(e.nombre)}</a>, ${esc(e.fecha_texto)}.</p>`).join("\n"),
      otros: gente.filter((x) => x.id !== p.id).map((x) => `<li><a href="${x.id}.html">${esc(x.nombre)}</a></li>`).join(""),
    }), [!p.cita && "cita", !p.foto_cita && "foto-cita", !p.texto && !p.instagram && "texto", !conTexto.length && "cuenta", !conFicha.length && "ficha", !fotos.length && "fotos", !suyosV.some((v) => v.foto) && "videos", !van.length && "evento"].filter(Boolean)),
  });
  // Las direcciones de antes (coches/<coche>.html) llevan a la persona.
  for (const c of suyos) escribir(`coches/${c.id}.html`, `<!doctype html>\n<html lang="es">\n<head>\n<meta charset="utf-8">\n<title>${esc(nombreCoche(c))} · ${esc(club.nombre)}</title>\n<meta http-equiv="refresh" content="0; url=../gente/${p.id}.html">\n<link rel="canonical" href="https://${club.dominio}/gente/${p.id}.html">\n</head>\n<body><p><a href="../gente/${p.id}.html">${esc(p.nombre)}</a></p></body>\n</html>\n`);
}

// ---------------------------------------------------------------- el resto
{
  const resto = videos.filter((v) => v !== ultimo);
  pagina({
    ruta: "redes.html", clave: "redes", titulo: "Vídeos", og: "videos",
    descripcion: `Mecánica en casa, viajes y circuito. El último: ${ultimo.titulo}.`,
    contenido: usar("redes", {
      grande: videoGrande(ultimo), titulo: esc(ultimo.titulo), pie: pieVideo(ultimo), enlace: enlaceVideo(ultimo),
      fichas: resto.filter((v) => v.foto).map((v) => fichaVideo(v)).join("\n"),
      filas: resto.filter((v) => !v.foto).map(filaVideo).join("\n"),
      youtube: esc(club.redes.youtube.url), instagram: esc(club.redes.instagram.url), tiktok: esc(club.redes.tiktok.url),
    }),
  });
}
pagina({
  ruta: "eventos.html", clave: "eventos", titulo: "Eventos", og: "eventos",
  descripcion: vigentes[0] ? `El próximo: ${vigentes[0].nombre}, ${vigentes[0].fecha_texto}, en ${vigentes[0].trazado?.nombre ?? vigentes[0].lugar}.` : "Los eventos a los que vamos.",
  contenido: usar("eventos", { titulo: tituloEventos(vigentes.length), eventos: vigentes.map(cartel).join("\n"), oculto: vigentes.length ? " hidden" : "", instagram: esc(club.redes.instagram.url) }),
});
const descargas = { tienda: esc(club.garaje.descarga_tienda), windows: esc(club.garaje.descarga_windows), android: esc(club.garaje.descarga_android) };
const videoGaraje = videos.find((v) => /Garaje/.test(v.titulo) && v.foto);
const pasoI = (sistema, lista) => lista.map(([texto, captura, alt]) => {
  const ruta = `img/instalar/${sistema}-${captura}.webp`;
  return `<li><p>${texto}</p>${captura ? ampliable("", ruta, alt) : ""}</li>`;
}).join("\n");
pagina({
  ruta: "garaje.html", clave: "garaje", titulo: "Garaje", og: "garaje",
  descripcion: "El programa del club, gratuito, para llevar el mantenimiento de tus coches y motos: qué toca, cuándo y qué pieza lleva. Para Windows y Android.",
  contenido: usar("garaje", {
    ...descargas, video: videoGrande(videoGaraje), video_titulo: esc(videoGaraje.titulo), youtube: esc(club.redes.youtube.url),
    c_inicio: ampliable("", "img/programa/inicio.webp", "Mi garaje, con dos coches y los próximos trabajos de los dos"),
    c_avisos: ampliable("", "img/programa/avisos.webp", "Avisos: tres trabajos que ya tocan, tres para pronto y tres con margen"),
    c_manual: ampliable("", "img/programa/manual.webp", "Manual de un BMW E39: dónde está cada filtro y qué hay que vigilar"),
    c_historial: ampliable("", "img/programa/historial.webp", "Historial de un BMW E39, con la fecha y los kilómetros de cada trabajo"),
    c_ficha: ampliable("", "img/programa/ficha.webp", "Ficha de un BMW E39: kilómetros, próximos trabajos y lo que hace falta comprar"),
    c_documentos: ampliable("", "img/programa/documentos.webp", "Documentos de un coche, con la fecha en que caduca cada uno"),
    pasos_windows: pasoI("windows", [
      [`Baja <a href="${esc(club.garaje.descarga_windows)}" rel="noopener">el instalador</a>.`],
      ["Cuando termine, haz doble clic en el archivo. Está en la carpeta Descargas."],
      ["Windows puede avisarte con una ventana azul. Es normal en programas pequeños que aún no tienen firma digital de pago. Pulsa <b>Más información</b>.", "3-mas-informacion", "Aviso «Windows protegió su PC», con «Más información» señalado"],
      ["Pulsa <b>Ejecutar de todas formas</b>.", "4-ejecutar", "El mismo aviso, con «Ejecutar de todas formas» señalado"],
      ["Se abre el instalador. Pulsa <b>Siguiente</b>.", "5-siguiente", "Bienvenida del instalador, con «Siguiente» señalado"],
      ["Cuando ponga «Instalación completada», pulsa <b>Siguiente</b> otra vez.", "6-siguiente", "Instalación completada, con «Siguiente» señalado"],
      ["Pulsa <b>Terminar</b> y el programa se abre solo.", "7-terminar", "Final del instalador, con «Terminar» señalado"],
    ]),
    pasos_android: pasoI("android", [
      [`Desde el móvil, baja <a href="${esc(club.garaje.descarga_android)}" rel="noopener">la app (.apk)</a>. También puedes leer el QR que te enseña el programa del ordenador.`],
      ["El navegador pregunta si quieres descargar el archivo: pulsa <b>Descargar</b>.", "2-descargar", "El navegador pregunta si quieres descargar el archivo"],
      ["Toca el aviso de <b>Archivo descargado</b>. Si se te ha ido, está en la carpeta Descargas.", "3-notificacion", "Aviso de «Archivo descargado»"],
      ["Si te pregunta con qué abrirlo, elige <b>Instalador de paquetes</b>. Si Android te pide permiso para instalar desde el navegador, dáselo.", "4-abrir-con", "«Abrir con», con «Instalador de paquetes» elegido"],
      ["Pulsa <b>Instalar</b>.", "5-instalar", "«¿Instalar esta aplicación?», con «Instalar» señalado"],
      ["Google Play Protect avisa de que no conoce la app. Pulsa <b>Más detalles</b>.", "6-mas-detalles", "Aviso de Google Play Protect, con «Más detalles» señalado"],
      ["Pulsa <b>Instalar sin analizar</b>, o <b>Analizar app</b> si prefieres que Google la revise antes.", "7-instalar-sin-analizar", "«Instalar sin analizar» señalado"],
      ["Abre la app y pulsa <b>Permitir</b>. En el ordenador ve a <b>Ajustes → Móvil → Enseñar el QR</b> y, en el móvil, pulsa <b>Leer el QR</b>.", "8-permitir-y-qr", "La app abierta, con «Leer el QR» señalado"],
    ]),
  }),
});
pagina({
  ruta: "tutoriales.html", clave: "garaje", titulo: "Tutoriales de Garaje", og: "garaje",
  descripcion: "Guías paso a paso, con capturas, para usar el programa Garaje.",
  contenido: usar("tutoriales", {
    tutoriales: tutoriales.tutoriales.map((x) => `<details class="tutorial" id="${x.id}">
<summary><h2>${esc(x.titulo)}</h2><span>${esc(x.resumen)}</span></summary>
<ol class="pasos">
${x.pasos.filter((s) => !s.solo_local).map((s) => {
  const rel = s.captura && `img/tutoriales/${s.captura}.webp`;
  return `<li><p>${s.texto}</p>${rel && existsSync(join(AQUI, "estatico", rel)) ? `<figure class="captura">${imagen("", rel, s.alt ?? "")}</figure>` : ""}</li>`;
}).join("\n")}
</ol>${x.cierre ? `\n<p>${x.cierre}</p>` : ""}
</details>`).join("\n"),
  }),
});
{
  const asunto = encodeURIComponent("Quiero probar Garaje para talleres"), texto = encodeURIComponent("Hola:\r\n\r\nMe gustaría participar en la prueba.\r\n\r\nTaller:\r\nLocalidad:\r\nCuántos somos:\r\nTeléfono (si preferís llamar):\r\n");
  pagina({
    ruta: "taller.html", clave: "taller", titulo: "Garaje para talleres", og: "taller",
    descripcion: "Quién lleva cada coche, qué le falta a cada trabajo y qué pieza está por pedir. Está en pruebas: si tienes un taller, escríbenos.",
    contenido: usar("taller", {
      correo: esc(club.correo), escribir: `mailto:${esc(club.correo)}?subject=${asunto}&amp;body=${texto}`,
      cap_tablero: ampliable("", "img/programa/taller.webp", "El tablero del taller: los trabajos sin asignar, los de cada mecánico y los que están parados", "captura"),
      cap_orden: ampliable("", "img/programa/taller-orden.webp", "Una orden de discos y pastillas, con dos pasos hechos y dos críticos por confirmar", "captura"),
    }),
  });
}
const enlaceCorreo = `<a href="mailto:${esc(club.correo)}">${esc(club.correo)}</a>`;
pagina({
  ruta: "contacto.html", clave: "contacto", titulo: "Contacto", descripcion: `Escríbenos a ${club.correo} o por Instagram.`,
  contenido: usar("contacto", {
    correo: enlaceCorreo,
    redes: ["instagram", "youtube", "tiktok"].map((k) => `<div><dt>${NOMBRE_RED[k]}</dt><dd><a href="${esc(club.redes[k].url)}" rel="noopener">${k === "youtube" ? "Rotary And Line" : esc(club.redes[k].texto)}</a></dd></div>`).join("\n"),
  }),
});
const legal = (n, titulo) => pagina({ ruta: `${n}.html`, titulo, contenido: usar(n, { correo: enlaceCorreo, dominio: esc(club.dominio) }) });
for (const [n, titulo] of Object.entries(LEGALES)) legal(n, titulo);
// La de la app, con su propia dirección para la ficha de Google Play (18 nov 2026).
legal("privacidad-garaje", "Privacidad de R&L Garaje");
// La 404 se enseña en cualquier carpeta: al publicar, todo desde la raíz del dominio.
pagina({ ruta: "404.html", titulo: "Por aquí no era", raiz: PUBLICAR ? "/" : "", contenido: usar("404", { raiz: PUBLICAR ? "/" : "" }) });

// ---------------------------------------------------------------- idiomas y repaso
if (PUBLICAR) {
  const { faltan, escritas: otras } = escribirIdiomas({ aqui: AQUI, salida: SALIDA, paginas: [...escritas], dominio: club.dominio });
  escritas.push(...otras);
  for (const [i, f] of Object.entries(faltan)) {
    if (f.size) console.log(`Idioma ${i}: ${f.size} textos sin traducir (salen en español).`);
    if (process.argv.includes("--faltan")) writeFileSync(join(AQUI, "idiomas", `faltan-${i}.json`), JSON.stringify([...f], null, 1) + "\n", "utf8");
  }
}
console.log(`Web generada en ${DIR_SALIDA}/: ${escritas.length} páginas.`);
const rastro = escritas.filter(([, h]) => /Por completar|\{\{|undefined|NaN/.test(h)).map(([n]) => n);
if (rastro.length) { console.error("¡OJO! Queda algo sin rellenar en: " + rastro.join(", ")); process.exitCode = 1; }
const sinTexto = gente.filter((p) => !p.cita).map((p) => p.nombre);
if (sinTexto.length) console.log(`Solo con fotos, a falta de su texto: ${sinTexto.join(", ")}.`);
