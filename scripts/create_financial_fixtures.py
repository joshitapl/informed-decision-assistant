"""Regenerate fictional financial fixtures; uses existing Pillow/PyMuPDF dependencies."""

from pathlib import Path

import pymupdf
from PIL import Image, ImageDraw, ImageFont

root = Path(__file__).resolve().parents[1]
out = root / "samples" / "financial"
out.mkdir(exist_ok=True)
normal = (root / "samples/english-personal-loan.txt").read_text()
fixtures = {
    "normal": normal,
    "zero-interest": normal.replace("18%", "0%").replace("₹7,230", "₹5,555.56"),
    "decimal-rate": normal.replace("18%", "12.75%"),
    "missing": "SYNTHETIC EXAMPLE ONLY\nPrincipal amount: ₹12,000.\nRepayment: 12 monthly instalments.\n",
    "conflicting": normal + "\nPrincipal amount: ₹20,000.\n",
    "tamil": (root / "samples/tamil-personal-loan.txt").read_text(),
    "simple-overdue": normal.replace("interest at 2%", "simple interest at 2%"),
}
for name, text in fixtures.items():
    (out / f"{name}.txt").write_text(text, encoding="utf-8")
image = Image.new("RGB", (1800, 700), "white")
draw = ImageDraw.Draw(image)
font = ImageFont.load_default(size=36)
for i, line in enumerate(
    [
        "SYNTHETIC TEST ONLY",
        "Repayment: 12 monthly instalments.",
        "Annual interest rate: 0% fixed per annum.",
    ]
):
    draw.text((40, 40 + i * 80), line, fill="black", font=font)
image.save(out / "scanned.png")
with pymupdf.open() as doc:
    page = doc.new_page(width=900, height=350)
    page.insert_image(page.rect, filename=str(out / "scanned.png"))
    doc.save(out / "scanned.pdf")
Image.new("RGB", (600, 300), "white").save(out / "unreadable.png")
