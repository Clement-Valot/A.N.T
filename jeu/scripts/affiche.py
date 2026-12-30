"""Peint une image dans le style du jeu : affiche imprimée (aplats, trame, traits noirs).

  python scripts/affiche.py source.png resultat.webp [largeur] [--clair 0.8]

La transparence est gardée. --clair sous 1 éclaircit une image sombre. Demande numpy, opencv-python-headless et Pillow.
"""
import argparse
import cv2
import numpy as np
from PIL import Image

INK, PAPER = "13201f", "f3e4c3"
COLOURS = [INK, "1d4d55", "2f8c8d", PAPER, "e9b44c", "dc6a2c", "8f3420", "7f8f3e", "3f5527", "c9b48a"]
PALETTE = np.array([[int(c[i:i + 2], 16) for i in (0, 2, 4)] for c in COLOURS], np.uint8)


def lab(image):
    return cv2.cvtColor(image.astype(np.float32) / 255, cv2.COLOR_RGB2LAB)


def poster(image, light=1.0, inside=None, palette=PALETTE):
    values = image[inside] if inside is not None else image
    low, high = np.percentile(values, 2), np.percentile(values, 98)
    flat = (np.clip((image.astype(np.float32) - low) / max(1, high - low), 0, 1) ** light * 255).astype(np.uint8)
    for _ in range(5):
        flat = cv2.bilateralFilter(flat, 9, 34, 9)
    hsv = cv2.cvtColor(flat, cv2.COLOR_RGB2HSV).astype(np.float32)
    hsv[..., 1] = np.clip(hsv[..., 1] * 1.25, 0, 255)
    flat = cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2RGB)
    height, width = flat.shape[:2]
    y, x = np.mgrid[:height, :width]
    dots = np.sin((x + y) / 5 * np.pi) * np.sin((x - y) / 5 * np.pi) * 9
    tones = lab(flat).copy()
    tones[..., 0] += dots.astype(np.float32)
    inks = lab(palette[None]).reshape(-1, 3)
    weight = np.array([.8, 1, 1], np.float32)
    distance = np.stack([(((tones - ink) * weight) ** 2).sum(-1) for ink in inks])
    colours = cv2.medianBlur(palette[distance.argmin(0)], 3)
    grey = cv2.cvtColor(flat, cv2.COLOR_RGB2GRAY).astype(np.float32) / 255
    edge = cv2.GaussianBlur(grey, (0, 0), 1.3) - cv2.GaussianBlur(grey, (0, 0), 2.34)
    line = 1 - np.clip((-edge - .010) * 70, 0, 1)[..., None]
    return (colours * line + PALETTE[0] * (1 - line)).astype(np.uint8)


def paint(source, width=None, light=1.0, palette=PALETTE):
    picture = Image.open(source).convert("RGBA") if not isinstance(source, Image.Image) else source.convert("RGBA")
    if width:
        picture = picture.resize((width, round(width * picture.height / picture.width)), Image.LANCZOS)
    alpha = np.array(picture)[..., 3]
    under = Image.new("RGBA", picture.size, (120, 112, 96, 255))
    under.alpha_composite(picture)
    result = poster(np.array(under.convert("RGB")), light, alpha > 128 if alpha.min() < 250 else None, palette)
    return Image.fromarray(np.dstack([result, alpha])) if alpha.min() < 250 else Image.fromarray(result)


if __name__ == "__main__":
    options = argparse.ArgumentParser()
    options.add_argument("source")
    options.add_argument("result")
    options.add_argument("width", nargs="?", type=int)
    options.add_argument("--clair", type=float, default=1.0)
    asked = options.parse_args()
    paint(asked.source, asked.width, asked.clair).save(asked.result, quality=86, method=6)
