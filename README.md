# Nepali Notice RAG Agent

AI-powered Nepali government notice extraction and grounded summarization system.

## Features
- Adaptive Extraction: Direct digital extraction with automatic OCR fallback for scanned or corrupted PDFs.
- Legacy Font Decoding: Automatically handles Preeti/Kantipur 8-bit Nepali fonts and font ligature encoding issues.
- Table Preservation: Intelligent gridline removal for accurate multi-column tables.
- Strict Grounding: Zero-hallucination summaries in structured Devanagari using Gemini.
- Source Traceability: Inspect page-by-page extracted text to verify facts directly against original source pages.
- Instant Regeneration: Refresh summary phrasing without re-uploading the document.

## Tech Stack
- Frontend: React, Vite, Tailwind CSS v4, Lucide React
- Backend: FastAPI, Python 3.13, PyMuPDF, Pytesseract, Pillow, httpx
- OCR: Tesseract OCR (Nepali nep + English eng)
- LLM: Google Gemini 3.5 Flash Lite
