import os
import tempfile
from io import BytesIO
from gtts import gTTS
from typing import List, Dict, Any
from fastapi import FastAPI, UploadFile, File, HTTPException,Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from app.services.pdf_services import extract_text_from_pdf
from app.services.summarizer import generate_nepali_summary
from app.services.qa_service import answer_notice_question
from urllib.parse import quote
from app.services.pdf_exporter import generate_summary_pdf

app = FastAPI(
    title="Nepali Notice RAG Agent",
    description="नेपाली सरकारी सूचनाहरूको तथ्यपरक विश्लेषण, सारांश तथा प्रश्नोत्तर प्रणाली",
    version="1.2.0"
)

# Enable CORS for React frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class ExportPdfRequest(BaseModel):
    filename: str
    summary: str
    total_pages: int = 1

class TTSRequest(BaseModel):
  text: str

class RegenerateRequest(BaseModel):
    extracted_text: str


class ChatRequest(BaseModel):
    question: str
    extracted_text: str = ""
    pages: List[Dict[str, Any]] = []
    is_regeneration: bool = False


@app.get("/")
def home():
    return {
        "message": "नेपाली सरकारी सूचना RAG प्रणाली सक्रिय छ।",
        "status": "success"
    }


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "language": "Nepali",
        "project": "Nepali Notice RAG Agent"
    }


@app.post("/api/notices/process")
async def process_notices(files: List[UploadFile] = File(...)):
    """
    Accepts one or multiple notice PDFs, processes each through adaptive
    extraction (PyMuPDF / OCR) and cleaning, and generates grounded summaries.
    """
    if not files:
        raise HTTPException(
            status_code=400,
            detail="कृपया कम्तीमा एउटा PDF फाइल अपलोड गर्नुहोस्।"
        )

    processed_documents = []

    for file in files:
        filename = file.filename or "unknown.pdf"

        if not filename.lower().endswith(".pdf"):
            processed_documents.append({
                "filename": filename,
                "success": False,
                "error": "फाइल मान्य PDF होइन। केवल .pdf फाइलहरू मात्र समर्थित छन्।"
            })
            await file.close()
            continue

        content = await file.read()

        if not content:
            processed_documents.append({
                "filename": filename,
                "success": False,
                "error": "अपलोड गरिएको फाइल खाली छ।"
            })
            await file.close()
            continue

        if len(content) > 10 * 1024 * 1024:
            processed_documents.append({
                "filename": filename,
                "success": False,
                "error": "फाइलको आकार १० MB भन्दा बढी छ।"
            })
            await file.close()
            continue

        if not content.startswith(b"%PDF-"):
            processed_documents.append({
                "filename": filename,
                "success": False,
                "error": "अपलोड गरिएको फाइल मान्य PDF होइन।"
            })
            await file.close()
            continue

        temp_path = None
        try:
            with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as temp_file:
                temp_file.write(content)
                temp_path = temp_file.name

            extract_result = extract_text_from_pdf(temp_path)

            if not extract_result["success"]:
                processed_documents.append({
                    "filename": filename,
                    "success": False,
                    "error": extract_result["message"]
                })
                continue

            extracted_text = extract_result["text"]
            summary_result = generate_nepali_summary(extracted_text)

            if not summary_result["success"]:
                processed_documents.append({
                    "filename": filename,
                    "success": False,
                    "error": summary_result["message"]
                })
                continue

            processed_documents.append({
                "filename": filename,
                "success": True,
                "total_pages": len(extract_result["pages"]),
                "summary": summary_result["summary"],
                "suggested_questions": summary_result.get("suggested_questions", []),
                "extracted_text": extracted_text,
                "pages": extract_result["pages"]
            })

        except Exception as error:
            processed_documents.append({
                "filename": filename,
                "success": False,
                "error": f"प्रशोधन गर्दा त्रुटि भयो: {str(error)}"
            })
        finally:
            if temp_path and os.path.exists(temp_path):
                os.remove(temp_path)
            await file.close()

    any_success = any(doc.get("success") for doc in processed_documents)
    if not any_success:
        raise HTTPException(
            status_code=422,
            detail="कुनै पनि PDF फाइलको सारांश तयार गर्न सकिएन।"
        )

    return {
        "success": True,
        "total_files": len(processed_documents),
        "documents": processed_documents
    }


@app.post("/api/notices/regenerate")
def regenerate_summary(payload: RegenerateRequest):
    """
    Regenerates the Nepali summary using cached text without re-uploading the PDF.
    """
    if not payload.extracted_text or len(payload.extracted_text.strip()) < 30:
        raise HTTPException(
            status_code=400,
            detail="पुनः सारांश तयार गर्न पर्याप्त पाठ फेला परेन।"
        )

    summary_result = generate_nepali_summary(payload.extracted_text)

    if not summary_result["success"]:
        raise HTTPException(
            status_code=500,
            detail=summary_result["message"]
        )

    return {
        "success": True,
        "summary": summary_result["summary"]
    }


@app.post("/api/notices/chat")
def chat_with_notice(payload: ChatRequest):
  result = answer_notice_question(
      question=payload.question,
      pages=payload.pages,
      extracted_text=payload.extracted_text,
      is_regeneration=payload.is_regeneration,
  )

  if not result.get("success"):
    raise HTTPException(
        status_code=400 if "प्रश्न" in result.get("message", "") else 500,
        detail=result.get("message"),
    )

  return result

@app.post("/api/notices/export-pdf")
def export_summary_pdf(payload: ExportPdfRequest):
    """
    Generates and downloads a formatted Nepali PDF named <filename>_summarized.pdf.
    """
    if not payload.summary.strip():
        raise HTTPException(status_code=400, detail="सारांश पाठ फेला परेन।")

    # Generate PDF bytes
    pdf_bytes = generate_summary_pdf(
        original_filename=payload.filename,
        summary_text=payload.summary,
        total_pages=payload.total_pages
    )

    # Determine output filename: e.g., सचन_summarized.pdf
    base_name = payload.filename.rsplit(".", 1)[0] if "." in payload.filename else payload.filename
    output_filename = f"{base_name}_summarized.pdf"
    encoded_filename = quote(output_filename)

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f"attachment; filename*=UTF-8''{encoded_filename}"
        }
    )

@app.post("/api/notices/tts")
def generate_nepali_audio(payload: TTSRequest):
  """Generates pure, authentic Nepali audio using Google's Nepali voice engine (lang='ne')."""
  text = payload.text.strip()
  if not text:
    raise HTTPException(status_code=400, detail="पाठ फेला परेन।")

  # Limit text to first 3000 characters for snappy playback
  clean_text = text[:3000]

  try:
    # lang='ne' guarantees authentic Nepali voice!
    tts = gTTS(text=clean_text, lang="ne", slow=False)
    audio_buffer = BytesIO()
    tts.write_to_fp(audio_buffer)
    audio_buffer.seek(0)

    return Response(content=audio_buffer.read(), media_type="audio/mpeg")
  except Exception as e:
    raise HTTPException(status_code=500, detail=f"अडियो बनाउन सकिएन: {str(e)}")