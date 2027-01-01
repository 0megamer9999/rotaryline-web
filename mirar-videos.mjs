// Mira los vídeos largos del canal y apunta los nuevos en datos/videos.json, con su miniatura. Sin claves ni dependencias.
// Lo ejecuta GitHub solo (.github/workflows/videos.yml); a mano: node mirar-videos.mjs
//   --avisar  acaba con error si YouTube no responde (una vez al día, para que GitHub mande un correo)
// Un vídeo con «pendiente» está programado: no sale en la web hasta que YouTube lo da por publicado.
// La foto es la miniatura, sin texto alternativo porque el título va al lado.
// Lo que se cambie a mano en un vídeo ya apuntado (título, foto, personas) se respeta.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = dirname(fileURLToPath(import.meta.url));
const leer = (n) => JSON.parse(readFileSync(join(AQUI, "datos", `${n}.json`), "utf8"));
const canal = /channel\/UC([\w-]{22})/.exec(leer("club").redes.youtube.url)?.[1];
if (!canal) throw new Error("No encuentro el canal en datos/club.json");
// La lista «UULF…» de un canal lleva solo sus vídeos largos, sin Shorts ni directos.
const FUENTE = process.env.FUENTE_VIDEOS ?? `https://www.youtube.com/feeds/videos.xml?playlist_id=UULF${canal}`;

const pausa = (s) => new Promise((r) => setTimeout(r, s * 1000));
async function pedir(url, veces = 3) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(20000), headers: { "accept-language": "es" } });
      if (r.ok) return r;
      throw new Error(`${r.status}`);
    } catch (e) {
      if (i >= veces) throw e;
      await pausa(i * 5);
    }
  }
}
const limpiar = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
const enMadrid = (f) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(f));

/** Los vídeos de la lista: id, título y día de publicación. */
export function leerLista(xml) {
  return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, e]) => {
    const de = (t) => limpiar(new RegExp(`<${t}>([\\s\\S]*?)</${t}>`).exec(e)?.[1] ?? "").trim();
    return { id: de("yt:videoId"), titulo: de("title").replace(/\s*\|\s*Rotary\s*&\s*Line\s*$/i, ""), publicado: de("published") };
  }).filter((v) => /^[\w-]{11}$/.test(v.id) && v.titulo && !Number.isNaN(Date.parse(v.publicado)));
}

/** La miniatura de YouTube, ya en .webp. Devuelve su ruta, o nada si no la hay. */
async function miniatura(id) {
  const ruta = `img/videos/yt-${id}.webp`, destino = join(AQUI, "estatico", ruta);
  if (existsSync(destino)) return ruta;
  for (const t of ["maxresdefault", "sddefault", "hqdefault"]) {
    try {
      const b = Buffer.from(await (await pedir(`https://i.ytimg.com/vi_webp/${id}/${t}.webp`, 2)).arrayBuffer());
      if (b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP") { writeFileSync(destino, b); return ruta; }
    } catch { /* se prueba la siguiente */ }
  }
}
/** «19:47». YouTube no siempre la da a un servidor: entonces sale solo la fecha, y se vuelve a probar en la pasada siguiente. */
async function duracion(id) {
  try {
    const s = Number(/"lengthSeconds":"(\d+)"/.exec(await (await pedir(`https://www.youtube.com/watch?v=${id}`, 1)).text())?.[1]);
    if (!s) return undefined;
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), dos = (n) => String(n).padStart(2, "0");
    return h ? `${h}:${dos(m)}:${dos(s % 60)}` : `${m}:${dos(s % 60)}`;
  } catch { return undefined; }
}
/** Pepe sale en todos; los demás, si el título los nombra. */
const quienes = (titulo) => leer("miembros").filter((p) => p.id === "pepe" || new RegExp(`(?<!\\p{L})${p.nombre.replace(/^El /, "")}(?!\\p{L})`, "iu").test(titulo)).map((p) => p.id);

let lista;
try {
  lista = leerLista(await (await pedir(FUENTE)).text());
  if (!lista.length) throw new Error("la lista ha venido vacía");
} catch (e) {
  console.log(`YouTube no responde (${e.message}): la web se queda como está.`);
  process.exit(process.argv.includes("--avisar") ? 1 : 0);
}

const videos = leer("videos"), antes = JSON.stringify(videos);
for (const v of lista) {
  const ya = videos.find((x) => x.id === v.id);
  if (ya) {
    if (ya.pendiente) { delete ya.pendiente; ya.fecha = enMadrid(v.publicado); console.log(`Ya publicado: ${ya.titulo}`); }
  } else {
    const dura = await duracion(v.id), foto = await miniatura(v.id);
    videos.push({ id: v.id, fecha: enMadrid(v.publicado), ...(dura && { dura }), titulo: v.titulo, ...(foto && { foto, alt: "" }), personas: quienes(v.titulo), automatico: true });
    console.log(`Nuevo: ${v.titulo}${dura ? "" : " (sin duración)"}${foto ? "" : " (sin miniatura)"}`);
  }
}
for (const v of videos.filter((x) => x.automatico && (!x.dura || !x.foto))) {
  if (!v.dura) { const d = await duracion(v.id); if (d) v.dura = d; }
  if (!v.foto) { const f = await miniatura(v.id); if (f) Object.assign(v, { foto: f, alt: "" }); }
}
videos.sort((a, b) => b.fecha.localeCompare(a.fecha));
if (JSON.stringify(videos) !== antes) writeFileSync(join(AQUI, "datos", "videos.json"), JSON.stringify(videos, null, 2) + "\n", "utf8");
else console.log("Nada nuevo.");
