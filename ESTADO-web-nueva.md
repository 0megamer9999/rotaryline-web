# Web nueva del club (31 dic 2026)

Rama `web-nueva`, solo en este equipo. **No está publicada**: rotaryline.es sigue con la de antes. Pepe la revisa junto con Garaje 0.13.

- Verla: doble clic en `vista/index.html` (o `py -3 servir.py` → http://localhost:4180).
- Rehacerla: `node construir.mjs` → `vista/` (solo español). `node construir.mjs --publicar` → `docs/` (diez idiomas; **solo con orden de Pepe**).

## Qué ha cambiado
- Páginas por persona (`gente/pepe.html`…) en vez de por coche. Las direcciones antiguas `coches/*.html` llevan a su dueño.
- Emblema original (el del tapamatrículas) en lugar del cromado.
- Mismos colores, letra y esquinas rectas que Garaje 0.13. Fuera degradados, brillos, animaciones de entrada y texto encima de las fotos.
- Dibujo del motor de cada coche: un círculo por cilindro y dos rotores para el RX-8.
- Vídeos: los 17 del canal con título, fecha y duración exactos. El recap (3 ene) está metido y sale solo al generar la web desde ese día.
- Eventos como cartel; al pasar la fecha se quita solo.
- Garaje con tres capturas reales de la 0.13 sobre el garaje de ejemplo. «Cómo instalarlo» tiene su página.
- Talleres con dos capturas (datos inventados) y botón de correo para apuntarse a la prueba.
- Al compartir un enlace sale una imagen propia de cada página.

## Provisional
- **Foto de portada:** `portada` en `datos/club.json`. Cuando esté la de grupo, se copia a `estatico/img/fotos/` y se cambia ahí la ruta (y `enfoque`, `enfoque_movil`, `alt`).
- **Retratos de Obed, el Barbas y Javi:** ahora sale su coche. Se cambia `foto` en `datos/miembros.json`.
- **Obed y Javi** no tienen texto: su página solo lleva fotos. Se rellenan `texto` y `cita`, y `texto` y `ficha` de su coche en `datos/coches.json`.

## Falta
1. Que Pepe dé por buenos los textos en español.
2. Traducir unos 238 textos a los otros idiomas: `node construir.mjs --publicar --faltan` deja la lista en `idiomas/faltan-*.json`.
3. Publicar: unir `web-nueva` a `main`, generar `docs/` y subir. Las descargas de Garaje apuntan siempre a la última versión.

## Comprobado
Las 21 páginas a 375, 1000, 1440 y 1920 px: sin desbordes, imágenes rotas ni enlaces internos muertos (`W:\Claude\web-informe-ia\mirar-web.mjs`). Menús, reproductor, tutoriales, redirecciones y eventos pasados (`probar-web.mjs`). La versión con idiomas se probó en una copia aparte, con los textos nuevos aún en español.
