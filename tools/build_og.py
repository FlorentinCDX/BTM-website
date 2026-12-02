"""Render img/og.png (1200x630 link-preview card) from the live figures in index.html (pip install playwright)."""
import pathlib
from playwright.sync_api import sync_playwright

root = pathlib.Path(__file__).resolve().parent.parent
CARD = """<!doctype html><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wght@500;800&family=Source+Serif+4:opsz,wght@8..60,400&display=swap">
<style>
  body {{ margin: 0; width: 1200px; height: 630px; background: #fbf9f4; font-family: Archivo, sans-serif; color: #2a3a52;
         display: grid; grid-template-columns: 1fr 520px; align-items: center; overflow: hidden; }}
  .t {{ padding: 0 0 0 72px; }}
  .v {{ font-weight: 800; font-size: 22px; letter-spacing: .14em; color: #a6634b; text-transform: uppercase; }}
  h1 {{ font-weight: 800; font-size: 76px; line-height: 1.02; margin: 18px 0 16px; letter-spacing: -.01em; }}
  p {{ font: 400 31px/1.3 'Source Serif 4', serif; color: #46557a; margin: 0; }}
  .bar {{ height: 8px; width: 360px; margin-top: 34px; border-radius: 4px;
          background: linear-gradient(90deg, #a6634b, #b0944f, #7e8a4f, #4e8582, #46557a); }}
  img {{ width: 500px; height: 500px; }}
</style>
<div class="t"><div class="v">NeurIPS 2026</div><h1>Beckmann<br>Transport Models</h1>
<p>From autonomous flows<br>to one-step maps</p><div class="bar"></div></div>
<img src="{img}">"""

with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_page(viewport={"width": 1000, "height": 1000}, device_scale_factor=2, color_scheme="light")
    page.goto((root / "index.html").as_uri())
    page.wait_for_function("window.__btm && window.__btm.ready")
    img = page.evaluate('document.getElementById("btm-side").toDataURL("image/png")')
    card = b.new_page(viewport={"width": 1200, "height": 630})
    card.set_content(CARD.format(img=img), wait_until="networkidle")
    card.screenshot(path=str(root / "img" / "og.png"))
    b.close()
print("wrote img/og.png")
