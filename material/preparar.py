# Prepara las imágenes de la web a partir de los originales: fotogramas de los vídeos del canal, capturas del programa y emblema.
# Uso: py -3 material/preparar.py        (necesita ffmpeg y Pillow; los originales están en W:, no se copian al repositorio)
import subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image, ImageEnhance

sys.stdout.reconfigure(encoding="utf-8")
IMG = Path(__file__).resolve().parent.parent / "estatico" / "img"
V = Path(r"W:\Rotary&line\Videos youtube")
BOB = V / "Cambio de bujias, y que más" / "MONTAJE"
TMP = Path(tempfile.mkdtemp())

# salida: (vídeo, segundo, ancho, recorte [x0, y0, x1, y1] en partes de 1 o None, brillo)
FOTOGRAMAS = {
    "fotos/pepe-retrato": (V / "Recap/Despedida/FINAL_despedida_4K.mp4", 99, 2000, None, 1),
    "fotos/anna-retrato": (BOB / "FINAL_bobinas_4K.mp4", 776, 1800, None, 1.12),
    "fotos/mario-surtidor": (V / "RX-8/MONTAJE/FINAL_largo_4K.mp4", 418, 1800, None, 1),
    "videos/recap": (V / "Recap/MONTAJE/FINAL_recap_4K.mp4", 350, 1600, None, 1),
    "videos/gracias": (V / "Recap/Despedida/FINAL_despedida_4K.mp4", 45, 1280, None, 1),
    "videos/bobinas": (BOB / "FINAL_bobinas_4K.mp4", 222, 1600, None, 1.12),
    "videos/bujias": (BOB / "FINAL_4K.mp4", 720, 1280, [0, 0, .86, .86], 1.15),
    "videos/garaje": (V / "Web y graraje/MONTAJE/FINAL_4K.mp4", 84, 1280, None, 1.05),
    "videos/rotativo": (V / "RX-8 vs 6 en linea/MONTAJE/FINAL_4K.mp4", 400, 1280, None, 1.05),
    "videos/pastillas": (V / "DIY CAmbio de pastillas/MONTAJE/FINAL_4K.mp4", 660, 1280, None, 1.2),
    "videos/escape": (V / "El escape roto/MONTAJE/FINAL_4K.mp4", 275, 1280, None, 1.05),
    "videos/rx8": (V / "RX-8/MONTAJE/FINAL_largo_4K.mp4", 580, 1280, None, 1),
}
CAPTURAS = {
    "programa/inicio": r"W:\Claude\web-informe-ia\garaje\inicio.png",
    "programa/documentos": r"W:\Claude\web-informe-ia\garaje\documentos.png",
    "programa/ficha": r"W:\Claude\web-informe-ia\garaje\ficha.png",
    "programa/avisos": r"W:\Claude\web-informe-ia\garaje\avisos.png",
    "programa/historial": r"W:\Claude\web-informe-ia\garaje\historial.png",
    "programa/manual": r"W:\Claude\web-informe-ia\garaje\manual.png",
    "programa/taller": r"W:\Claude\web-informe-ia\talleres\taller.png",
    "programa/taller-orden": r"W:\Claude\web-informe-ia\talleres\orden.png",
}

def guardar(im, nombre, ancho, calidad=82):
    im = im.convert("RGB")
    if im.width > ancho:
        im = im.resize((ancho, round(im.height * ancho / im.width)), Image.LANCZOS)
    f = IMG / f"{nombre}.webp"; f.parent.mkdir(parents=True, exist_ok=True)
    im.save(f, "WEBP", quality=calidad, method=5)
    return f"{nombre}.webp {im.size} {f.stat().st_size // 1024}K"

def fotograma(dato):
    nombre, (video, seg, ancho, corte, brillo) = dato
    png = TMP / (nombre.replace("/", "_") + ".png")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-threads", "2", "-ss", str(seg), "-i", str(video), "-frames:v", "1", str(png)], check=True)
    im = Image.open(png).convert("RGB")
    if corte:
        im = im.crop([round(c * (im.width if i % 2 == 0 else im.height)) for i, c in enumerate(corte)])
    if brillo != 1:
        im = ImageEnhance.Brightness(im).enhance(brillo)
    return guardar(im, nombre, ancho)

def captura(dato):
    nombre, archivo = dato
    im = Image.open(archivo)
    if nombre == "programa/taller-orden":  # la ventana de la orden, sin el fondo borroso
        im = im.crop((262, 48, 1176, 852)) if im.width == 1440 else im.crop((round(im.width * .1875), round(im.height * .06), round(im.width * .8135), round(im.height * .942)))
    return guardar(im, nombre, 1800, 86)

def emblema():
    """El emblema plano del club (el de los tapamatrículas y el de la app), a 512 px y con fondo transparente."""
    im = Image.open(r"C:\Users\pepes\Garaje-013\app\src\assets\emblema-provisional.png").convert("RGBA")
    im.resize((512, 512), Image.LANCZOS).save(IMG / "emblema.webp", "WEBP", quality=90, method=6)
    return "emblema.webp"

def mosaico():
    """Las ocho fotos de la portada, una por coche, a un tamaño que cargue rápido (datos/coches.json, «mosaico»)."""
    import json
    coches = json.loads((IMG.parent.parent / "datos" / "coches.json").read_text(encoding="utf-8"))
    return [guardar(Image.open(IMG.parent / c["mosaico"]["de"]), f"mosaico/{c['id']}", 1000, 80) for c in coches]

def compartir():
    """Imágenes de 1200 × 630 para cuando se pega un enlace (JPG: WhatsApp no siempre enseña WebP)."""
    out = IMG / "og"; out.mkdir(exist_ok=True)
    G = IMG / "fotos/galeria"
    lista = {
        "club": (G / "opel-astra-tt/04.webp", .5, .42), "pepe": (IMG / "fotos/pepe-retrato.webp", .5, .5), "mario": (IMG / "fotos/mario-rx8.webp", .5, .6),
        "anna": (IMG / "fotos/anna-retrato.webp", .4, .35), "dani": (IMG / "fotos/dani-i20n.webp", .5, .52), "obed": (IMG / "fotos/obed-i20n.webp", .5, .5),
        "barbas": (IMG / "fotos/barbas-fiesta.webp", .5, .6), "javi": (IMG / "fotos/javi-s2000.webp", .5, .6), "eventos": (G / "bmw-e39/05.webp", .5, .5),
        "garaje": (IMG / "programa/avisos.webp", 0, 0), "taller": (IMG / "programa/taller.webp", 0, 0), "videos": (IMG / "videos/bobinas.webp", .5, .5),
    }
    for n, (f, cx, cy) in lista.items():
        im = Image.open(f).convert("RGB"); r = 1200 / 630
        w, h = (im.width, round(im.width / r)) if im.width / im.height < r else (round(im.height * r), im.height)
        x, y = round((im.width - w) * cx), round((im.height - h) * cy)
        im.crop((x, y, x + w, y + h)).resize((1200, 630), Image.LANCZOS).save(out / f"{n}.jpg", quality=84, optimize=True)
    return f"og: {len(lista)}"

if __name__ == "__main__":
    solo = sys.argv[1:]
    if not solo or "fotogramas" in solo:
        with ThreadPoolExecutor(4) as ex:
            for r in ex.map(fotograma, FOTOGRAMAS.items()): print(r)
    if not solo or "capturas" in solo:
        with ThreadPoolExecutor(4) as ex:
            for r in ex.map(captura, CAPTURAS.items()): print(r)
        print(emblema())
    if not solo or "mosaico" in solo: print(*mosaico(), sep="\n")
    if not solo or "compartir" in solo: print(compartir())
