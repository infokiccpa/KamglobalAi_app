from pathlib import Path

root = Path(__file__).resolve().parent.parent
files = [
    root / "src/components/Header.jsx",
    root / "src/components/Footer.jsx",
    root / "src/pages/Home.jsx",
    root / "src/pages/About.jsx",
    root / "src/admin/AdminApp.jsx",
    root / "src/admin/AdminLogin.jsx",
    root / "index.html",
]

for path in files:
    text = path.read_text(encoding="utf-8")
    next_text = (
        text.replace("/logo.png?v=6", "/logo.png?v=7")
        .replace("width={913}", "width={558}")
        .replace("height={640}", "height={320}")
        .replace('width="913"', 'width="558"')
        .replace('height="640"', 'height="320"')
        .replace("favicon-32x32.png?v=8", "favicon-32x32.png?v=9")
        .replace("favicon-16x16.png?v=8", "favicon-16x16.png?v=9")
        .replace("apple-touch-icon.png?v=8", "apple-touch-icon.png?v=9")
        .replace("favicon.ico?v=8", "favicon.ico?v=9")
    )
    if next_text != text:
        path.write_text(next_text, encoding="utf-8")
        print("updated", path.name)
    else:
        print("no change", path.name)
