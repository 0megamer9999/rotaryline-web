# Encargo: traducir la web del club

La web de Rotary&Line (club de coches) está en español. `faltan-<idioma>.json` es una lista de textos de sus páginas. Escribe `W:\Claude\rotaryline-web-nueva\idiomas\<idioma>.json`: un objeto JSON `{ "texto español exacto": "traducción", … }` con **todos** los textos de la lista, en UTF-8. Si ya existe, añade lo que falte.

1. La clave se copia exacta, con sus etiquetas (`<b>`, `<em>`, `<a href="…">`, `<span …>`) y sus entidades (`&amp;`, `&rarr;`). En la traducción van las mismas etiquetas, con los mismos atributos y direcciones; solo cambia el texto.
2. Las comillas dobles de dentro se escapan (`\"`). En un texto que es un atributo no metas comillas dobles rectas.
3. No se traducen nombres propios, marcas, modelos, Rotary&Line, Garaje (nombre de la aplicación), nombres de red social ni direcciones. Si un texto es solo eso, pon el mismo valor.
4. Tono: cercano, de club de amigos, tratando de tú. Los relatos de los miembros están en primera persona: que suenen a persona. Los textos legales, precisos y sin añadir ni quitar nada.
5. **Los botones del programa que se citan** (en `<b>…</b>` en los tutoriales y en «Cómo instalarlo») se escriben como salen en el programa en ese idioma: búscalos con Grep en `C:\Users\pepes\Garaje-013\app\src\idioma\<idioma>\` (la clave es la frase española). Los de Windows y Android, como los escribe ese sistema en ese idioma.
6. Términos: `C:\Users\pepes\Garaje-diseno-ia\diseno\v0.12.1\glosario-<idioma>.md` (gallego: `diseno\v0.12\glosario-gl.md`; inglés: `diseno\v0.12\glosario.md`).
7. Los títulos y los botones, cortos como el original.
   Los títulos de los vídeos se traducen. «El Barbas» es un apodo: no se traduce. Las personas de la web son Pepe, Mario, Dani, Obed, el Barbas y Javi (ellos) y Anna (ella); no supongas el género de nadie más.
8. Añade además esta clave: `Esta página es una traducción. Si algo no coincide, vale la versión en español.`

Antes de traducir, mira con Grep cómo se dijeron ya los mismos términos en `<idioma>.json` (taller, avisos, pegatina de la ITV, par de apriete…) y sé coherente. Escribe lo tuyo en un archivo aparte, `W:\Claude\rotaryline-web-nueva\idiomas\nuevo-<idioma>.json`, sin tocar `<idioma>.json`; lo une `node W:\Claude\rotaryline-web-nueva\idiomas\unir.mjs <idioma>`. Al final, desde PowerShell: `$env:Path = "C:\Users\pepes\AppData\Local\Microsoft\WinGet\Packages\OpenJS.NodeJS.LTS_Microsoft.Winget.Source_8wekyb3d8bbwe\node-v24.19.0-win-x64;$env:Path"; node W:\Claude\rotaryline-web-nueva\idiomas\comprobar.mjs <idioma>` y corrige lo que diga. No construyas la web, no toques nada más y no uses git. Traduce tú: nada de traductores automáticos ni agentes. Respuesta de menos de 80 palabras.