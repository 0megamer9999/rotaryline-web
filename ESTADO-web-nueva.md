# Web nueva del club (segunda vuelta, 1 ene 2027)

**Publicada el 1 ene 2027** con Garaje 0.13, por orden de Pepe. Rama `main`.

- Verla: doble clic en `vista/index.html` (o `py -3 servir.py` → http://localhost:4180).
- Rehacerla: `node construir.mjs` → `vista/` (solo español). `node construir.mjs --publicar` → `docs/` (diez idiomas; se sube **solo con orden de Pepe**).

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
1. **Mirar el domingo 3 ene por la tarde** que el recap ha salido solo.
2. Traducciones hechas el 1 ene (nueve idiomas, 0 textos sin traducir, también con el recap). Convendría que las leyera un nativo. Para textos nuevos: `--publicar --faltan`, `idiomas/ENCARGO.md` y `idiomas/unir.mjs`.
3. Las frases de Obed y Javi: se las pedirá Pepe. Al meterlas hay que traducirlas.
## Se pone al día sola (`.github/workflows/videos.yml`)
Activa desde el 1 ene 2027, con orden de Pepe. Probada en GitHub: lee el canal, no publica si no hay nada y publica si lo hay. Sin probar allí: bajar la miniatura y la duración de un vídeo que entre solo (aquí sí).
- GitHub mira la lista pública de vídeos largos del canal: los domingos de 12 a 16 h (hora española de invierno) cada cuarto de hora, y el resto cada dos horas. Si hay algo nuevo, rehace `docs/`, lo sube y pide publicar. También quita el evento que ya ha pasado.
- `mirar-videos.mjs` apunta el vídeo en `datos/videos.json` con su miniatura, duración y quién sale (Pepe siempre; los demás, si el título los nombra). Lo que se corrija ahí a mano se respeta.
- Un vídeo programado se puede preparar antes con `"pendiente": true`, su foto y su título traducido: sale cuando YouTube lo publica. Así está el recap.
- En un vídeo que entra solo, el título sale en español en todos los idiomas hasta que se traduzca; la fecha sí se traduce.
- Una vez al día, si YouTube no responde, GitHub manda un correo. **Antes de tocar la web: `git pull`**, porque puede haber cambios hechos por GitHub.

## Comprobado
Las 19 páginas a 375, 1000, 1440 y 1920 px, sin desbordes, imágenes rotas ni enlaces muertos (`W:\Claude\web-informe-ia\mirar-web.mjs`); 21 pruebas de lo que se pulsa y se mueve (`probar-web.mjs`); siete eventos inventados y la versión con idiomas, en una copia aparte.
Capturas del programa: `servir-garaje.mjs` y `garaje-ejemplo.mjs`, en la misma carpeta.
