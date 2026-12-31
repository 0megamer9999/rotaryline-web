# Web del club Rotary&Line

Web estática. Sin cookies, sin rastreo, sin CDNs ni Google Fonts (las fuentes van en `estatico/fuentes`). YouTube solo se carga al pulsar el último vídeo (`youtube-nocookie.com`).

## Cómo se construye
Hace falta Node (>= 18) y nada más.
- **`node construir.mjs`** → `vista/`, solo en español, para repasarla. Se abre con doble clic en `vista/index.html`.
- **`node construir.mjs --publicar`** → `docs/`, lo que sirve GitHub Pages, con los diez idiomas y el `CNAME`.
- No edites `vista/` ni `docs/` a mano: se borran y se regeneran. Lo estático está en `estatico/`.

## Dónde se cambia cada cosa
- **Portada, quiénes somos, cómo conducimos, menú y redes:** `datos/club.json`.
- **Personas:** `datos/miembros.json` (`enfoque` = qué parte de la foto se ve en grande; `tira` = en la fila del inicio y en el móvil). Si falta la cita o el texto, ese bloque no sale.
- **Coches:** `datos/coches.json` (`cilindros`: un número, o `"2r"` para dos rotores; sin él no se dibuja el motor).
- **Vídeos:** `datos/videos.json`. Con `foto` salen en grande; sin ella, en la lista. Los de fecha futura no salen hasta ese día.
- **Eventos:** `datos/eventos.json`. Al pasar `fecha_fin` se quitan solos.
- **Tutoriales:** `datos/tutoriales.json`; las capturas, con `capturar-tutoriales.mjs` y `anotar.py`.
- **Fotogramas, capturas del programa, emblema e imágenes para compartir:** `py -3 material/preparar.py [fotogramas] [capturas] [compartir]`.
- **Aspecto:** `estatico/css/estilos.css`. **Cabecera y pie:** `plantillas/base.html`.
- **Idiomas:** `idiomas.mjs` y `idiomas/`. Lo que no esté traducido sale en español y se avisa al publicar.

## Reglas de diseño
El color lo ponen las fotos. El rojo es para la barra, el «&» y un botón por página. El texto nunca va encima de una foto. Primero la persona y luego el coche. Si no hay nada que enseñar, no hay hueco.
