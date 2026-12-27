#!/usr/bin/env python3
"""Build OSC Layers into shareable artifacts.

Outputs (in ./dist):
  OSC-Layers.html        one self-contained HTML file (send by WhatsApp/email, open in any browser)
  web/                   installable PWA folder (index.html + assets + manifest + service worker + icons)
  osc-layers-web.zip     zip of web/ ready to drag onto Netlify Drop / any static host
  README.txt             short Hebrew instructions
"""
from __future__ import annotations

import base64
import hashlib
import re
import shutil
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DIST = ROOT / "dist"


def data_uri(path: Path) -> str:
    mime = "image/png" if path.suffix.lower() == ".png" else "application/octet-stream"
    return f"data:{mime};base64," + base64.b64encode(path.read_bytes()).decode("ascii")


def main() -> None:
    index = (ROOT / "index.html").read_text(encoding="utf-8")
    css = (ROOT / "styles.css").read_text(encoding="utf-8")
    js = (ROOT / "app.js").read_text(encoding="utf-8")
    sw = (ROOT / "sw.js").read_text(encoding="utf-8")
    manifest = (ROOT / "manifest.webmanifest").read_text(encoding="utf-8")

    stamp = hashlib.sha256((css + "\n" + js).encode("utf-8")).hexdigest()[:8]

    if DIST.exists():
        shutil.rmtree(DIST)
    web = DIST / "web"
    (web / "icons").mkdir(parents=True, exist_ok=True)

    # ---------- deployable PWA folder ----------
    (web / "styles.css").write_text(css, encoding="utf-8")
    (web / "app.js").write_text(js, encoding="utf-8")
    (web / "manifest.webmanifest").write_text(manifest, encoding="utf-8")
    for icon in (ROOT / "icons").glob("*.png"):
        shutil.copy2(icon, web / "icons" / icon.name)

    web_index = re.sub(r"styles\.css\?v=[^\"']+", f"styles.css?v={stamp}", index)
    web_index = re.sub(r"app\.js\?v=[^\"']+", f"app.js?v={stamp}", web_index)
    (web / "index.html").write_text(web_index, encoding="utf-8")

    web_sw = re.sub(r'const CACHE = "osc-layers-[^"]+";', f'const CACHE = "osc-layers-{stamp}";', sw)
    web_sw = re.sub(r"styles\.css\?v=[^\"']+", f"styles.css?v={stamp}", web_sw)
    web_sw = re.sub(r"app\.js\?v=[^\"']+", f"app.js?v={stamp}", web_sw)
    (web / "sw.js").write_text(web_sw, encoding="utf-8")

    # ---------- single-file build ----------
    single = index
    single = re.sub(r'^\s*<link rel="manifest"[^>]*>\s*$', "", single, flags=re.M)
    single = re.sub(r'^\s*<link rel="stylesheet" href="styles\.css\?v=[^"]+"\s*/>\s*$',
                    lambda _: "<style>\n" + css + "\n  </style>", single, flags=re.M)
    safe_js = re.sub(r"</script", r"<\\/script", js, flags=re.I)
    single = re.sub(r'^\s*<script src="app\.js\?v=[^"]+"></script>\s*$',
                    lambda _: "<script>\n" + safe_js + "\n  </script>", single, flags=re.M)
    single = single.replace('href="icons/icon-192.png"', f'href="{data_uri(ROOT / "icons" / "icon-192.png")}"')
    single = single.replace('href="icons/apple-touch-icon.png"', f'href="{data_uri(ROOT / "icons" / "apple-touch-icon.png")}"')
    assert 'href="manifest.webmanifest"' not in single
    assert "styles.css?" not in single
    assert 'src="app.js' not in single
    (DIST / "OSC-Layers.html").write_text(single, encoding="utf-8")

    # ---------- zip for static hosting ----------
    zip_path = DIST / "osc-layers-web.zip"
    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zf:
        for path in sorted(web.rglob("*")):
            if path.is_file():
                zf.write(path, path.relative_to(web).as_posix())

    # ---------- instructions ----------
    readme = """OSC Layers — חבילת שיתוף
============================

1) קובץ בודד לשליחה ישירה (וואטסאפ / מייל / טלגרם)
   OSC-Layers.html
   - פותחים אותו בכל דפדפן במחשב או באנדרואיד; הכול כלול בקובץ אחד, בלי אינטרנט.
   - באייפון: קובץ HTML מצורף לפעמים לא מריץ JavaScript (תצוגה מקדימה של Files).
     לכן לאייפון הכי טוב לשלוח קישור (ראה סעיף 2).

2) פרסום מהיר כקישור (מומלץ לשלוח לחברים בטלפון)
   osc-layers-web.zip — אתר סטטי מוכן (PWA).
   - נכנסים ל-https://app.netlify.com/drop וגוררים לשם את הקובץ osc-layers-web.zip
     (אפשר גם את התיקייה web/). תוך שניות מתקבל קישור ציבורי ב-HTTPS.
   - שולחים לחברים את הקישור. בטלפון:
       * אנדרואיד/Chrome: תפריט ← "התקן אפליקציה" / "הוסף למסך הבית".
       * אייפון/Safari: כפתור השיתוף ← "הוסף למסך הבית".
     מרגע זה האפליקציה נפתחת במסך מלא כמו אפליקציה ועובדת גם בלי אינטרנט.
   - אפשר גם להעלות את התיקייה web/ ל-GitHub Pages, Cloudflare Pages, Vercel וכו'.
   - הקובץ zip מכיל את index.html בשורש, כך שאפשר לחלץ ולפתוח גם בלי שרת.

הערות
- המיקרופון עובד רק ב-HTTPS או ב-localhost (לא בקובץ מקומי file://).
- תאורת המסך במסך מלא (Fullscreen API) עובדת ב-Chrome/אנדרואיד; ב-iPhone ההבהוב ממלא את החלון.
- הכול רץ מקומית בדפדפן; אין שרת ואין איסוף מידע.
"""
    (DIST / "README.txt").write_text(readme, encoding="utf-8")

    def size(p: Path) -> str:
        return f"{p.stat().st_size / 1024:.0f} KB"

    print(f"build {stamp} done")
    print("  dist/OSC-Layers.html      ", size(DIST / "OSC-Layers.html"))
    print("  dist/osc-layers-web.zip   ", size(zip_path))
    print("  dist/web/                 ", len(list(web.rglob('*'))), "entries")


if __name__ == "__main__":
    main()
