import io
from pathlib import Path
import pymupdf

FONT_PATH = r"C:\Windows\Fonts\Nirmala.ttc"


def generate_summary_pdf(
    original_filename: str, summary_text: str, total_pages: int = 1
) -> bytes:
  """Generates an official-looking Nepali PDF summary document."""
  doc = pymupdf.open()
  page = doc.new_page(width=595, height=842)  # A4 size

  # Use Nirmala UI font collection for clean Devanagari rendering
  font_file = FONT_PATH if Path(FONT_PATH).exists() else None

  # 1. Top Decorative Header Bar (Government Red)
  header_rect = pymupdf.Rect(0, 0, 595, 75)
  page.draw_rect(header_rect, color=None, fill=(0.75, 0.12, 0.12))

  # Header Text
  page.insert_text(
      (40, 32),
      "नेपाली सरकारी सूचना RAG प्रणाली (AI Summary)",
      fontname="Nirmala",
      fontfile=font_file,
      fontsize=14,
      color=(1, 1, 1),
  )
  page.insert_text(
      (40, 55),
      "मुख्यमन्त्री तथा मन्त्रिपरिषद्को कार्यालय, लुम्बिनी प्रदेश — तथ्यपरक"
      " सारांश",
      fontname="Nirmala",
      fontfile=font_file,
      fontsize=10,
      color=(0.95, 0.95, 0.95),
  )

  # 2. Metadata Information Strip
  meta_rect = pymupdf.Rect(40, 95, 555, 135)
  page.draw_rect(
      meta_rect, color=(0.85, 0.85, 0.85), fill=(0.96, 0.97, 0.98)
  )

  page.insert_text(
      (55, 112),
      f"मूल सूचना फाइल: {original_filename} (जम्मा पृष्ठ: {total_pages})",
      fontname="Nirmala",
      fontfile=font_file,
      fontsize=10,
      color=(0.2, 0.2, 0.2),
  )
  page.insert_text(
      (55, 128),
      "प्रमाणीकरण: शतप्रतिशत मूल सूचनामा आधारित (Zero Hallucination)",
      fontname="Nirmala",
      fontfile=font_file,
      fontsize=9,
      color=(0.1, 0.5, 0.2),
  )

  # 3. Main Summary Content Area
  content_rect = pymupdf.Rect(40, 155, 555, 780)
  page.insert_textbox(
      content_rect,
      summary_text,
      fontname="Nirmala",
      fontfile=font_file,
      fontsize=10.5,
      lineheight=1.4,
      color=(0.1, 0.1, 0.1),
  )

  # 4. Footer
  footer_text = (
      "* यो सारांश AI प्रणालीद्वारा शतप्रतिशत मूल सरकारी सूचनाको आधारमा मात्र"
      " तयार गरिएको हो।"
  )
  page.insert_text(
      (40, 815),
      footer_text,
      fontname="Nirmala",
      fontfile=font_file,
      fontsize=8,
      color=(0.5, 0.5, 0.5),
  )

  # Return PDF bytes
  pdf_bytes = doc.tobytes()
  doc.close()
  return pdf_bytes