"""Junta los cuadros renderizados en WebP animados para la versión HTML+CSS.
Uso: python tools/armar_webp.py <carpeta_frames> <presentacion/img/personajes>"""
import sys, os
from PIL import Image

src, dst = sys.argv[1], sys.argv[2]
os.makedirs(dst, exist_ok=True)
for name in sorted(os.listdir(src)):
    d = os.path.join(src, name)
    if not os.path.isdir(d) or name.startswith('.'):
        continue
    files = sorted(f for f in os.listdir(d) if f.endswith('.webp'))
    frames = [Image.open(os.path.join(d, f)).convert('RGB').resize((450, 570), Image.LANCZOS) for f in files]
    ms = 83 if 'vuelta' in name else 67  # vuelta a 12 fps, clips a 15 fps
    out = os.path.join(dst, name + '.webp')
    frames[0].save(out, save_all=True, append_images=frames[1:], duration=ms, loop=0, quality=72, method=6)
    print(f'{name}: {len(frames)} cuadros, {os.path.getsize(out) // 1024} KB')
