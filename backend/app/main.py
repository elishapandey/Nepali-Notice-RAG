import os
import tempfile
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from app.services.pdf_services import extract_text_from_pdf
from app.services.summarizer import generate_nepali_summary

app = FastAPI(
    title="Nepali Notice RAG Agent",
    description="नेपाली सरकारी सूचनाहरूको तथ्यपरक विश्लेषण र सारांश प्रणाली",
    version="1.0.0"
)

# Enable CORS for React frontend (default ports 3000, 5173)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class RegenerateRequest(BaseModel):
    extracted_text: str


@app.get("/")
def home():
    return {
        "message": "नेपाली सरकारी सूचना सारांश प्रणाली सक्रिय छ।",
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
async def process_notice(file: UploadFile = File(...)):
    """
    Complete pipeline:
    1. Validates uploaded PDF.
    2. Performs adaptive extraction (Direct or OCR).
    3. Cleans and normalizes Nepali text.
    4. Generates strictly grounded Nepali summary with page traceability.
    """
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(
            status_code=400,
            detail="कृपया PDF फाइल मात्र अपलोड गर्नुहोस्।"
        )

    content = await file.read()

    if not content:
        raise HTTPException(
            status_code=400,
            detail="अपलोड गरिएको फाइल खाली छ।"
        )

    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(
            status_code=413,
            detail="फाइलको आकार १० MB भन्दा बढी हुनु हुँदैन।"
        )

    if not content.startswith(b"%PDF-"):
        raise HTTPException(
            status_code=400,
            detail="अपलोड गरिएको फाइल मान्य PDF होइन।"
        )

    temp_path = None

    try:
        with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as temp_file:
            temp_file.write(content)
            temp_path = temp_file.name

        # 1. Extraction & Cleaning
        extract_result = extract_text_from_pdf(temp_path)

        if not extract_result["success"]:
            raise HTTPException(
                status_code=422,
                detail=extract_result["message"]
            )

        extracted_text = extract_result["text"]

        # 2. Grounded Summarization
        summary_result = generate_nepali_summary(extracted_text)

        if not summary_result["success"]:
            raise HTTPException(
                status_code=500,
                detail=summary_result["message"]
            )

        return {
            "success": True,
            "filename": file.filename,
            "total_pages": len(extract_result["pages"]),
            "summary": summary_result["summary"],
            "extracted_text": extracted_text,
            "pages": extract_result["pages"]
        }

    except HTTPException:
        raise
    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"प्रशोधन गर्दा त्रुटि भयो: {str(error)}"
        )
    finally:
        if temp_path and os.path.exists(temp_path):
            os.remove(temp_path)
        await file.close()


@app.post("/api/notices/regenerate")
def regenerate_summary(payload: RegenerateRequest):
    """
    Regenerates the Nepali summary using already extracted text without re-uploading the PDF.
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
