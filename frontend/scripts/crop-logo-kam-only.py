"""Crop logo to Kam wordmark only (remove Global Group Co. subtitle)."""
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public"
SRC = OUT / "images" / "brand" / "kam-global-group-source.jpg"
FALLBACK = Path(
    r"C:\Users\Admin\.cursor\projects\d-vps-project\assets"
    r"\Glossy_Kam_Global_Group_Logo__1_-2ea5f63c-d741-4d8e-b884-132313f11b61.jpg"
)


def unmix_white(img: Image.Image) -> Image.Image:
    rgb = np.asarray(img.convert("RGB")).astype(np.float32) / 255.0
    alpha = 1.0 - rgb.min(axis=2)
    alpha = np.clip((alpha - 0.035) / 0.965, 0.0, 1.0)
    safe = np.maximum(alpha, 1e-4)[..., None]
    color = np.clip((rgb - (1.0 - safe)) / safe, 0.0, 1.0)
    return Image.fromarray((np.dstack([color, alpha]) * 255).round().astype(np.uint8), "RGBA")


def trim(img: Image.Image, pad: int = 8, thresh: int = 18) -> Image.Image:
    a = np.asarray(img)[..., 3]
    ys, xs = np.where(a > thresh)
    box = (
        max(int(xs.min()) - pad, 0),
        max(int(ys.min()) - pad, 0),
        min(int(xs.max()) + pad + 1, img.width),
        min(int(ys.max()) + pad + 1, img.height),
    )
    return img.crop(box)


def fit_height(img: Image.Image, h: int) -> Image.Image:
    return img.resize((max(1, round(img.width * h / img.height)), h), Image.LANCZOS)


def square(img: Image.Image, size: int, inset: float = 0.08, bg=None) -> Image.Image:
    canvas = Image.new("RGBA", (size, size), bg or (0, 0, 0, 0))
    inner = round(size * (1 - 2 * inset))
    scale = inner / max(img.width, img.height)
    piece = img.resize(
        (max(1, round(img.width * scale)), max(1, round(img.height * scale))),
        Image.LANCZOS,
    )
    canvas.alpha_composite(piece, ((size - piece.width) // 2, (size - piece.height) // 2))
    return canvas


def isolate_orange_k(img: Image.Image) -> Image.Image:
    arr = np.asarray(img).copy()
    r = arr[..., 0].astype(int)
    g = arr[..., 1].astype(int)
    b = arr[..., 2].astype(int)
    a = arr[..., 3]
    orange = ((r - b) > 35) & ((r - g) > 10) & (a > 20)
    mask = np.zeros(a.shape, dtype=bool)
    mask[:, : int(img.width * 0.58)] = True
    orange &= mask
    solid = ndimage.binary_fill_holes(ndimage.binary_closing(orange & (a > 80), iterations=2))
    soft = ndimage.binary_dilation(solid, iterations=1) & orange
    src_rgb = np.asarray(img.convert("RGB"))
    out = arr.copy()
    out[..., :3] = np.where(solid[..., None], src_rgb, out[..., :3])
    out[..., 3] = np.where(solid, 255, np.where(soft, a, 0))
    return trim(Image.fromarray(out, "RGBA"), pad=4, thresh=20)


def kam_only(lockup: Image.Image) -> Image.Image:
    """Keep the Kam wordmark; drop the Global Group Co. subtitle band."""
    a = np.asarray(lockup)[..., 3]
    row = (a > 24).mean(axis=1)
    # Find a quiet horizontal gap in the lower half (between Kam and subtitle)
    mid = lockup.height // 2
    lower = row[mid:]
    # Prefer the emptiest stretch in the lower 55%
    window = max(4, lockup.height // 40)
    scores = np.convolve(lower, np.ones(window) / window, mode="valid")
    gap_local = int(np.argmin(scores))
    cut = mid + gap_local + window // 2
    # Safety: subtitle is usually bottom ~28–38%
    cut = min(cut, int(lockup.height * 0.72))
    cut = max(cut, int(lockup.height * 0.52))
    return trim(lockup.crop((0, 0, lockup.width, cut)), pad=6)


def main() -> None:
    src_path = SRC if SRC.exists() else FALLBACK
    src = Image.open(src_path).convert("RGB")
    lockup = trim(unmix_white(src), pad=10)
    kam = kam_only(lockup)
    print("full", lockup.size, "kam-only", kam.size, "aspect", round(kam.width / kam.height, 3))

    master = fit_height(kam, 320)
    master.save(OUT / "logo.png", optimize=True)
    master.save(OUT / "logo-full.png", optimize=True)
    fit_height(kam, 160).save(OUT / "logo-mark.png", optimize=True)
    fit_height(kam, 120).save(OUT / "logo-nav.png", optimize=True)

    k_img = isolate_orange_k(kam)
    print("k-only", k_img.size)
    square(k_img, 512, inset=0.1).save(OUT / "favicon.png", optimize=True)
    square(k_img, 32, inset=0.06).save(OUT / "favicon-32x32.png", optimize=True)
    square(k_img, 16, inset=0.02).save(OUT / "favicon-16x16.png", optimize=True)
    square(k_img, 256, inset=0.08).save(OUT / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
    square(k_img, 180, inset=0.16, bg=(255, 255, 255, 255)).save(
        OUT / "apple-touch-icon.png", optimize=True
    )

    og = Image.new("RGBA", (1200, 630), (255, 255, 255, 255))
    piece = fit_height(kam, 360)
    og.alpha_composite(piece, ((1200 - piece.width) // 2, (630 - piece.height) // 2))
    og.convert("RGB").save(OUT / "og-image.jpg", quality=92)

    for name in [
        "logo.png",
        "logo-full.png",
        "logo-mark.png",
        "logo-nav.png",
        "favicon.png",
        "favicon-32x32.png",
        "favicon-16x16.png",
        "apple-touch-icon.png",
        "og-image.jpg",
    ]:
        im = Image.open(OUT / name)
        print(f"{name}: {im.size}")


if __name__ == "__main__":
    main()
