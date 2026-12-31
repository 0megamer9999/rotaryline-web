// Genera la web estática a partir de datos/*.json y plantillas/*.html. Sin dependencias: solo Node (>= 18).
//   node construir.mjs             -> vista/  (para revisarla: solo en español; se abre con doble clic en vista/index.html)
//   node construir.mjs --publicar  -> docs/   (la que se sube, con sus diez idiomas; borra y rehace docs/)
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
// Un vídeo con fecha futura (ya programado en YouTube) no sale hasta que se genera la web ese día o después.
const videos = leerJson("videos").filter((v) => v.fecha <= HOY).sort((a, b) => b.fecha.localeCompare(a.fecha));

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
/** La firma de motor: un círculo por cilindro o un rotor por cámara. */
const NUMEROS = ["", "un", "dos", "tres", "cuatro", "cinco", "seis"];
function firma(c) {
  if (!c?.cilindros) return "";
  const rotor = String(c.cilindros).endsWith("r"), n = parseInt(c.cilindros, 10), paso = rotor ? 33 : 24;
  const dibujo = Array.from({ length: n }, (_, i) => {
    const x = (rotor ? 16 : 12) + i * paso;
    if (!rotor) return `<circle cx="${x}" cy="12" r="9.5"/>`;
    const camara = Array.from({ length: 49 }, (_, k) => { const t = (k / 48) * 2 * Math.PI; return `${(x + 12.2 * Math.cos(t) + 1.9 * Math.cos(3 * t)).toFixed(1)} ${(12 + 9.2 * Math.sin(t) + 1.2 * Math.sin(3 * t)).toFixed(1)}`; }).join("L");
    const v = [0, 1, 2].map((k) => { const t = (i ? Math.PI : 0) + (k * 2 * Math.PI) / 3; return `${(x + 8.2 * Math.cos(t)).toFixed(1)} ${(12 + 8.2 * Math.sin(t)).toFixed(1)}`; });
    return `<path d="M${camara}Z"/><path class="macizo" d="M${v[0]}A14.2 14.2 0 0 1 ${v[1]}A14.2 14.2 0 0 1 ${v[2]}A14.2 14.2 0 0 1 ${v[0]}Z"/>`;
  }).join("");
  const w = rotor ? n * paso - 1 : n * paso;
  return `<svg class="firma" viewBox="0 0 ${w} 24" width="${w}" height="24" role="img" aria-label="Motor de ${NUMEROS[n]} ${rotor ? "rotores" : "cilindros en línea"}">${dibujo}</svg>`;
}

// ---------------------------------------------------------------- piezas comunes
const NOMBRE_RED = { youtube: "YouTube", instagram: "Instagram", tiktok: "TikTok" };
const LEGALES = { "aviso-legal": "Aviso legal", privacidad: "Privacidad", cookies: "Cookies" };

function menuHtml(raiz, actual) {
  return club.menu.map((m) => {
    const aqui = m.pagina === actual ? ' aria-current="page"' : "";
    const href = `${raiz}${m.pagina}.html${m.ancla ? `#${m.ancla}` : ""}`;
    if (!m.desplegable) return `<li><a href="${href}"${aqui}>${esc(m.texto)}</a></li>`;
    const partes = m.desplegable === "gente"
      ? [...gente.map((p) => [`gente/${p.id}.html`, p.nombre, juntar(susCoches(p).map(nombreCoche))]), ["como-conducimos.html", "Cómo conducimos", ""]]
      : [["garaje.html", "Qué trae", ""], ["instalar.html", "Cómo instalarlo", ""], ["tutoriales.html", "Tutoriales", ""]];
    return `<li class="con-sub"><a href="${href}"${aqui}>${esc(m.texto)}</a><button class="abre-sub" type="button" aria-expanded="false" aria-label="Mostrar ${esc(m.texto)}"><svg viewBox="0 0 12 8" width="12" height="8" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M1 1.5l5 5 5-5"/></svg></button>
<ul class="submenu">${partes.map(([h, a, b]) => `<li><a href="${raiz}${h}">${esc(a)}${b ? ` <span>${esc(b)}</span>` : ""}</a></li>`).join("")}</ul></li>`;
  }).join("\n");
}

const VERSION = Date.now().toString(36);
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
const pieVideo = (v) => `${fechaTexto(v.fecha)} · ${v.dura}`;
/** Una ficha de vídeo: fotograma, título y fecha. Lleva a YouTube. */
const fichaVideo = (v, raiz = "") => `<a class="video" href="${enlaceVideo(v)}" rel="noopener">${v.foto ? `<span class="marco">${imagen(raiz, v.foto, v.alt)}</span>` : ""}<b>${esc(v.titulo)}</b><small>${pieVideo(v)}</small></a>`;
const filaVideo = (v) => `<li><a href="${enlaceVideo(v)}" rel="noopener"><b>${esc(v.titulo)}</b><small>${pieVideo(v)}</small></a></li>`;
/** El último, grande: el reproductor de YouTube solo se carga al pulsar. */
const videoGrande = (v) => `<button class="fachada" type="button" data-marco="https://www.youtube-nocookie.com/embed/${esc(v.id)}?autoplay=1&amp;rel=0" data-titulo="${esc(v.titulo)}" aria-label="Ver el vídeo: ${esc(v.titulo)}">${imagen("", v.foto, v.alt, { prisa: true })}<span class="play" aria-hidden="true"><svg viewBox="0 0 24 24" width="30" height="30" fill="currentColor"><path d="M7 4l13 8-13 8z"/></svg></span></button>`;
const ultimo = videos.find((v) => v.foto);

// ---------------------------------------------------------------- eventos
const trazado = (e) => (e.trazado?.d ? `<svg class="trazado" viewBox="${esc(e.trazado.caja)}" fill="none" role="img" aria-label="Trazado del ${esc(e.trazado.nombre)}"><path d="${esc(e.trazado.d)}"/></svg>` : "");
function diasEvento(e) {
  const [a, m, d] = partir(e.fecha), [, m2, d2] = partir(e.fecha_fin ?? e.fecha);
  return { dias: d === d2 && m === m2 ? `${d}` : m === m2 ? `${d}–${d2}` : `${d}`, mes: MESES[m - 1], ano: a };
}
const vigentes = eventos.filter((e) => (e.fecha_fin ?? e.fecha) >= HOY);
const cartel = (e) => {
  const { dias, mes, ano } = diasEvento(e);
  const van = e.asistentes.map((x) => [personaDe(x.miembro), cocheDe(x.coche)]).filter(([p, c]) => p && c);
  return `<article class="cartel" data-hasta="${esc(e.fecha_fin ?? e.fecha)}">
<div class="cartel-texto">
<p class="cartel-fecha"><b>${dias}</b> <span>${mes} ${ano}</span></p>
<h2>${esc(e.nombre)}</h2>
<p class="grande">${esc(e.trazado?.nombre ?? e.lugar)}</p>
<p>${esc(e.nota)}</p>
${e.enlace ? `<p><a href="${esc(e.enlace)}" rel="noopener">La web del evento</a></p>` : ""}
</div>
${trazado(e)}
<div class="van"><h3>Vamos ${NUMEROS[van.length] ?? van.length}</h3><ul>${van.map(([p, c]) => `<li><a href="gente/${p.id}.html">${imagen("", p.foto, "", { enfoque: p.tira })}<b>${esc(p.nombre)}</b><small>${esc(nombreCoche(c))}</small></a></li>`).join("")}</ul></div>
${e.trazado?.credito ? `<p class="credito">${esc(e.trazado.credito)}</p>` : ""}
</article>`;
};

// ---------------------------------------------------------------- inicio
{
  const p = club.portada, sig = vigentes[0];
  pagina({
    ruta: "index.html", clave: "index", titulo: club.nombre,
    contenido: quitar(usar("inicio", {
      portada: imagen("", p.foto, p.alt, { prisa: true }),
      enfoque: esc(p.enfoque), enfoque_movil: esc(p.enfoque_movil),
      titulo: esc(p.titulo), texto: esc(p.texto),
      gente: gente.map((m) => `<li><a href="gente/${m.id}.html"><span class="marco">${imagen("", m.foto, m.alt, { enfoque: m.tira })}</span><b>${esc(m.nombre)}</b><small>${esc(juntar(susCoches(m).map(nombreCoche)))}</small>${susCoches(m).every((c) => c.cilindros) ? susCoches(m).map(firma).join("") : ""}</a></li>`).join("\n"),
      video: fichaVideo(ultimo),
      evento: sig ? (() => { const { dias, mes, ano } = diasEvento(sig); return `<a class="prox" href="eventos.html" data-hasta="${esc(sig.fecha_fin ?? sig.fecha)}">${trazado(sig)}<span><b class="prox-fecha">${dias} ${mes}</b><b class="prox-nombre">${esc(sig.nombre)}</b><small>${esc(sig.trazado?.nombre ?? sig.lugar)}, ${ano}. Vamos ${esc(juntar(sig.asistentes.map((x) => personaDe(x.miembro)?.nombre).filter(Boolean)))}.</small></span></a>`; })() : "",
      quienes: club.quienes_somos.map((x) => `<p>${conMarca(x)}</p>`).join("\n"),
      quienes_foto: imagen("", club.quienes_foto.archivo, club.quienes_foto.alt),
      captura: imagen("", "img/programa/avisos.webp", "La pantalla de avisos de Garaje, ordenada por lo que antes toca"),
      tienda: esc(club.garaje.descarga_tienda),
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
  const pares = fotos.map((f) => { const [w, h] = medidas(f.archivo); return `<a href="${raiz}${esc(f.archivo)}"${h > w * 1.05 ? ' class="alta"' : ""}>${imagen(raiz, f.archivo, f.alt)}</a>`; });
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
pagina({
  ruta: "como-conducimos.html", clave: "index", titulo: "Cómo conducimos",
  descripcion: "Nos gusta correr, pero no a costa de los demás. Cómo conducimos y qué entendemos por un proyecto de coche.",
  contenido: usar("como-conducimos", {
    video: esc(club.conducimos_video), cartel: esc(club.conducimos_video.replace(/\.mp4$/, ".jpg")),
    partes: club.conducimos.map((x) => `<section><h2>${esc(x.titulo)}</h2>\n${parrafos(x.parrafos)}</section>`).join("\n"),
  }),
});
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
  contenido: usar("eventos", { eventos: vigentes.map(cartel).join("\n"), oculto: vigentes.length ? " hidden" : "", instagram: esc(club.redes.instagram.url) }),
});
const descargas = { tienda: esc(club.garaje.descarga_tienda), windows: esc(club.garaje.descarga_windows), android: esc(club.garaje.descarga_android) };
pagina({
  ruta: "garaje.html", clave: "garaje", titulo: "Garaje", og: "garaje",
  descripcion: "El programa gratuito con el que llevamos el mantenimiento de nuestros coches: qué toca, cuándo y qué pieza lleva. Para Windows y Android.",
  contenido: usar("garaje", {
    ...descargas, youtube: `https://youtu.be/${videos.find((v) => /Garaje/.test(v.titulo)).id}`,
    cap_avisos: imagen("", "img/programa/avisos.webp", "Avisos: tres trabajos que ya tocan, tres para pronto y tres con margen", { prisa: true }),
    cap_historial: imagen("", "img/programa/historial.webp", "Historial de un BMW E39, con la fecha y los kilómetros de cada trabajo"),
    cap_manual: imagen("", "img/programa/manual.webp", "Manual de un BMW E39: dónde está cada filtro y qué hay que vigilar"),
  }),
});
const paso = (nombre, alt, clase = "dialogo") => (existsSync(join(AQUI, "estatico", "img", "instalar", `${nombre}.webp`)) ? `<figure class="captura${clase ? ` ${clase}` : ""}">${imagen("", `img/instalar/${nombre}.webp`, alt)}</figure>` : "");
pagina({
  ruta: "instalar.html", clave: "garaje", titulo: "Cómo instalar Garaje", og: "garaje",
  descripcion: "Garaje, paso a paso: en Windows, desde la Microsoft Store o con el instalador, y en Android.",
  contenido: usar("instalar", {
    ...descargas,
    w3: paso("windows-3-mas-informacion", "Aviso «Windows protegió su PC», con «Más información» señalado"),
    w4: paso("windows-4-ejecutar", "El mismo aviso, con «Ejecutar de todas formas» señalado"),
    w5: paso("windows-5-siguiente", "Bienvenida del instalador, con «Siguiente» señalado"),
    w6: paso("windows-6-siguiente", "Instalación completada, con «Siguiente» señalado"),
    w7: paso("windows-7-terminar", "Final del instalador, con «Terminar» señalado"),
    a2: paso("android-2-descargar", "El navegador pregunta si quieres descargar el archivo", "movil"),
    a3: paso("android-3-notificacion", "Aviso de «Archivo descargado»", "movil"),
    a4: paso("android-4-abrir-con", "«Abrir con», con «Instalador de paquetes» elegido", "movil"),
    a5: paso("android-5-instalar", "«¿Instalar esta aplicación?», con «Instalar» señalado", "movil"),
    a6: paso("android-6-mas-detalles", "Aviso de Google Play Protect, con «Más detalles» señalado", "movil"),
    a7: paso("android-7-instalar-sin-analizar", "«Instalar sin analizar» señalado", "movil"),
    a8: paso("android-8-permitir-y-qr", "La app abierta, con «Leer el QR» señalado", "movil"),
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
      cap_tablero: imagen("", "img/programa/taller.webp", "El tablero del taller: los trabajos sin asignar, los de cada mecánico y los que están parados", { prisa: true }),
      cap_orden: imagen("", "img/programa/taller-orden.webp", "Una orden de discos y pastillas, con dos pasos hechos y dos críticos por confirmar"),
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
