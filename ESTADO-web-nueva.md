# Web nueva del club (segunda vuelta, 1 ene 2027)

Rama `web-nueva`, solo en este equipo. **No está publicada**: rotaryline.es sigue con la de antes. Pepe la revisa junto con Garaje 0.13.

- Verla: doble clic en `vista/index.html` (o `py -3 servir.py` → http://localhost:4180).
- Rehacerla: `node construir.mjs` → `vista/` (solo español). `node construir.mjs --publicar` → `docs/` (diez idiomas; **solo con orden de Pepe**).

## Lo que pidió Pepe el 1 ene y cómo ha quedado
- **Barra:** bloque liso con el emblema dentro, en el rojo vivo de la web original (`#ff1a0a`). El primer apartado es «El club».
- **Principal = el club:** mosaico de los ocho coches, el nombre, «Quiénes somos» y «Nuestra filosofía» con los textos originales enteros (ya no hay página aparte de cómo conducimos), «Siete amigos y ocho coches» con una frase pequeña bajo cada foto, el último vídeo y «Próximo evento». Garaje ya no sale en la principal.
- **Personas:** la ficha del coche y las modificaciones van antes de las fotos; después, los vídeos y dónde encontrarnos.
- **Eventos:** «Siguiente evento» o «Siguientes eventos» según los que haya. El primero sale en grande y los demás en lista; al pasar uno, sube el siguiente solo.
- **Garaje:** primero por qué existe (texto original) con su vídeo, luego qué trae con seis capturas que se agrandan, y cómo instalarlo en la misma página.
- **Talleres:** franjas separadas y «¿Quieres probarlo?» al final.
- **Vídeos y Contacto:** sin tocar.

## Animaciones (le gustan: no quitarlas)
- Dos rotores girando y seis pistones en la portada; al lado de cada coche, su motor en pequeño (1-5-3-6-2-4, 1-3-4-2 o 1-2-3), que acelera al pasar por encima.
- El circuito, con un coche por cada uno que va, de su color (`pintura` en `datos/coches.json`); frenan en las curvas. Vale para cualquier evento con `trazado`.
- Fotos de la portada que entran y respiran, vídeo de la carretera detrás de la filosofía, y textos que entran al bajar.
- Todo se para con «reducir movimiento» y sin JavaScript la web se lee entera.

## Provisional
- **Foto de grupo:** cuando la haya, sustituye al mosaico en `plantillas/inicio.html`. Las del mosaico salen de `mosaico` en `datos/coches.json` (`py -3 material/preparar.py mosaico`).
- **Retratos de Obed, el Barbas y Javi:** ahora sale su coche. Se cambia `foto` en `datos/miembros.json`.
- **Obed y Javi** no tienen texto: se rellenan `corto`, `texto` y `cita`, y `texto` y `ficha` de su coche.
- **i20 de Obed:** tres cilindros con un rayo (`microhibrido` en `datos/coches.json`). Pepe lo supone; falta que Obed lo confirme.
- La captura del paso 4 de Windows enseña el nombre de archivo de la 0.7.0.

## Falta
1. **Se publica a la vez que Garaje 0.13** (decidido por Pepe el 1 ene), cuando él pruebe la 0.13 y dé la orden. El 1 ene dio por buena la web («esta sí me convence»). Entonces: unir `web-nueva` a `main`, `node construir.mjs --publicar`, mirar `docs/` y subir. Si se genera desde el 3 ene, el recap ya sale.
2. Traducciones hechas el 1 ene (nueve idiomas, 0 textos sin traducir, también con el recap). Convendría que las leyera un nativo. Para textos nuevos: `--publicar --faltan`, `idiomas/ENCARGO.md` y `idiomas/unir.mjs`.
3. Las frases de Obed y Javi: se las pedirá Pepe. Al meterlas hay que traducirlas.
## Comprobado
Las 19 páginas a 375, 1000, 1440 y 1920 px, sin desbordes, imágenes rotas ni enlaces muertos (`W:\Claude\web-informe-ia\mirar-web.mjs`); 21 pruebas de lo que se pulsa y se mueve (`probar-web.mjs`); siete eventos inventados y la versión con idiomas, en una copia aparte.
Capturas del programa: `servir-garaje.mjs` y `garaje-ejemplo.mjs`, en la misma carpeta.
