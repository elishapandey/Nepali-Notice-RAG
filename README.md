# Nepali Notice RAG Agent: AI-Powered Government Notice Intelligence

An end-to-end AI system designed to ingest, decode, extract, summarize, and query formal Nepali Government Notice PDFs with **strict factual grounding (Zero Hallucination)**, page-by-page source traceability, native Nepali voice synthesis, and branded PDF export.

Target Organization: **Office of the Chief Minister and Council of Ministers, Lumbini Province** ([ocmcm.lumbini.gov.np](https://ocmcm.lumbini.gov.np/))

---

## 🌟 Key Features

1. **Adaptive Multi-Tier PDF Extraction:**
   - **Direct PyMuPDF Extraction:** Instant, lossless extraction for modern digitally-generated Unicode PDFs.
   - **Legacy Font Decoding:** Automatically detects 8-bit Preeti/Kantipur fonts and legacy JasperReports character encodings.
   - **400 DPI Nepali Tesseract OCR:** Automatic fallback for scanned image documents and degraded files.
2. **Table Gridline Removal Preprocessor:**
   - Automatically detects and erases horizontal and vertical table borders, eliminating the #1 cause of OCR row skipping.
   - Preserves 100% of data rows in multi-column employee transfer and budget tables.
3. **Strictly Grounded Nepali Summaries:**
   - 6-point structured summary in clean Devanagari powered by Google Gemini 3.5 Flash Lite.
   - Declares missing attributes as 'सूचनामा उल्लेख नभएको' rather than hallucinating false dates, numbers, or offices.
4. **Interactive Nepali RAG Q&A:**
   - Ask natural-language questions about any uploaded notice in Nepali.
   - Every answer is tagged with exact page citations (e.g., \[स्रोत: पृष्ठ १]\).
   - Generates 3-4 dynamic, AI-suggested questions tailored specifically to each uploaded notice.
5. **Diverse Phrasing Regeneration:**
   - Summary and Q&A answers can be regenerated on demand with higher temperature (=0.7$) for alternative phrasing without altering underlying facts.
6. **Accessibility & Export:**
   - **Native Nepali Audio (gTTS):** Pure Nepali neural voice synthesis (\lang='ne'\) reads all 6 summary points aloud.
   - **Branded PDF Export:** Download official summary reports named \<original_filename>_summarized.pdf\.
7. **Source Traceability Panel:**
   - Inspect raw page-by-page OCR/digital text alongside the summary to verify any fact against the original notice.
8. **Multi-PDF Batch Processing:**
   - Upload multiple notices simultaneously with an interactive document switcher.

---

## 🏗️ System Architecture

\\\
                      [ User Uploads Notice PDFs ]
                                   │
                                   ▼
                   [ File Signature & Size Validation ]
                        (%PDF-, Max 10MB per file)
                                   │
                                   ▼
             ┌───────────────────────────────────────────┐
             │         Page-by-Page Quality Check        │
             └───────────────────────────────────────────┘
                                   │
         ┌─────────────────────────┴─────────────────────────┐
         │                                                   │
  [ Valid Unicode Text ]                       [ Empty, Corrupted, or Preeti ]
         │                                                   │
         ▼                                                   ▼
[ Direct Fast PyMuPDF ]                       [ 400 DPI High-Res Page Render ]
                                                             │
                                                             ▼
                                              [ Table Gridline Removal Filter ]
                                              (Erases horizontal & vertical lines)
                                                             │
                                                             ▼
                                              [ Tesseract OCR (nep + eng) ]
         │                                                   │
         └─────────────────────────┬─────────────────────────┘
                                   │
                                   ▼
                 [ Nepali Text Cleaner & Normalizer ]
           (Strips emblem noise, normalizes danda ।, NFKC)
                                   │
                                   ▼
                 [ Gemini 3.5 Flash Lite Reasoning ]
                                   │
         ┌─────────────────────────┼─────────────────────────┐
         │                         │                         │
         ▼                         ▼                         ▼
 [ 6-Point Structured ]  [ 3-4 Dynamic AI ]     [ Grounded Q&A Chat ]
  Devanagari Summary      Suggested Questions    with Page Citations
         │                         │                         │
         └─────────────────────────┼─────────────────────────┘
                                   │
                                   ▼
           [ Export & Accessibility: gTTS Audio & PDF Export ]
\\\

---

## 📊 Real Notice Case Studies Tested

| Notice Tested | File Size | Document Type | Extraction Strategy | Key Facts Extracted Correctly |
|---|---|---|---|---|
| **सरव_लषट_२०८३०८२४.pdf** | 140 KB | 2-Page Tabular Transfer List | Gridline Removal + 400 DPI OCR | Exact count: 33 employees transferred, Decision date: २०८३/०८/२४, Preserved Supreme Court sub judice legal note |
| **सचन.pdf** | 889 KB | Formal Public Circular | Preeti Font Detection + OCR | Title: Model One-Stop Service Center, 10-day deadline, Identified fine-print exceptions (Arghakhanchi & Bardiya excluded) |
| **सतरकतक_लग_अनरध__.pdf** | 407 KB | Weather Alert Bulletin | OCR + Cleaner | Period: २०८३ असोज ९-११, Identified all 4 emergency hotlines: 1155, 1234, 100, 1114 |

---

## 🛠️ Technology Stack

- **Frontend:** React 19, Vite, Tailwind CSS v4, Lucide React
- **Backend:** Python 3.13, FastAPI, Uvicorn, httpx, python-dotenv
- **Document Processing:** PyMuPDF (Fitz)
- **OCR Engine:** Tesseract OCR v5.5 (Nepali \
ep\ + English \eng\ traineddata)
- **AI / LLM:** Google Gemini 3.5 Flash Lite
- **Voice Synthesis:** gTTS (Google Text-to-Speech with \lang='ne'\)
- **PDF Generation:** PyMuPDF with Microsoft Nirmala UI font collection

---

## 🚀 Setup & Installation

### Prerequisites
- Python 3.11+
- Node.js 18+ & npm
- Tesseract OCR installed with \
ep\ language pack

### 1. Backend Setup
\\\ash
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
\\\

Create \ackend/.env\ and add your Gemini API Key:
\\\env
GEMINI_API_KEY=AIzaSyYourActualKeyHere
\\\

Start the FastAPI backend:
\\\ash
uvicorn app.main:app --reload
\\\
Backend runs at: \http://127.0.0.1:8000\

### 2. Frontend Setup
In a new terminal:
\\\ash
cd frontend
npm install
npm run dev
\\\
Frontend runs at: \http://localhost:5173\

---

## 🔌 API Endpoints Reference

| Method | Endpoint | Description |
|---|---|---|
| \POST\ | \/api/notices/process\ | Batch upload notice PDFs -> Adaptive OCR -> Clean -> Grounded Summary -> Dynamic Questions |
| \POST\ | \/api/notices/regenerate\ | Re-phrase summary with dynamic temperature without re-uploading |
| \POST\ | \/api/notices/chat\ | Interactive Q&A chat with exact page citations (\[स्रोत: पृष्ठ १]\) |
| \POST\ | \/api/notices/tts\ | Synthesizes pure native Nepali audio (\lang='ne'\) |
| \POST\ | \/api/notices/export-pdf\ | Generates downloadable branded PDF (\<filename>_summarized.pdf\) |
| \GET\ | \/health\ | Backend health check endpoint |

---

## 📄 License
This project is developed for educational and public governance transparency purposes.
