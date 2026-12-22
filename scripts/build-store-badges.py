"""Découpe les badges Google Play / App Store fournis en deux images propres.

Source : image fournie par l'utilisateur (fond en damier clair, JPEG sans transparence).
On recadre chaque badge sur son rectangle noir, puis on applique un masque à coins
arrondis pour rendre l'extérieur transparent sans toucher aux textes blancs intérieurs.
Exécution : python scripts/build-store-badges.py
"""

from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
SOURCE = Path(r"C:\Users\HP\Pictures\99-998186_1000-x-699-48-apple-and-google-play.png")
OUTPUT = ROOT / "public" / "icons"
TARGET_HEIGHT = 96
CORNER_RATIO = 0.15


def build() -> None:
    if not SOURCE.exists():
        raise SystemExit(f"Image source absente : {SOURCE}")
    image = Image.open(SOURCE).convert("RGB")
    width, height = image.size
    middle = height // 2
    halves = [image.crop((0, 0, width, middle)), image.crop((0, middle, width, height))]

    OUTPUT.mkdir(parents=True, exist_ok=True)
    names = ["badge-google-play.png", "badge-app-store.png"]
    for crop, name in zip(halves, names):
        gray = crop.convert("L")
        dark = gray.point(lambda value: 255 if value < 100 else 0)
        bbox = dark.getbbox()
        if bbox is None:
            raise SystemExit(f"Badge introuvable dans {name}.")
        badge = crop.crop(bbox).convert("RGBA")
        badge_width, badge_height = badge.size
        radius = round(badge_height * CORNER_RATIO)
        mask = Image.new("L", badge.size, 0)
        draw = ImageDraw.Draw(mask)
        draw.rounded_rectangle(
            (0, 0, badge_width - 1, badge_height - 1),
            radius=radius,
            fill=255,
        )
        badge.putalpha(mask)
        ratio = TARGET_HEIGHT / badge_height
        resized = badge.resize((round(badge_width * ratio), TARGET_HEIGHT), Image.LANCZOS)
        resized.save(OUTPUT / name, optimize=True)
        print(f"{name} : {resized.width}x{resized.height}")


if __name__ == "__main__":
    build()
