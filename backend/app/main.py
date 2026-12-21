import os
import tempfile
from typing import List
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from app.services.pdf_services import extract_text_from_pdf
from app.services.summarizer import generate_nepali_summary

app = FastAPI(
    title="Nepali Notice RAG Agent",
    description="नेपाली सरकारी सूचनाहरूको तथ्यपरक विश्लेषण र सारांश प्रणाली (Multi-PDF Support)",
    version="1.1.0"
)

# Enable CORS for React frontend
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
        "message": "नेपाली सरकारी सूचना सारांश प्रणाली सक्रिय छ। (बहु-फाइल सपोर्ट)",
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
    Accepts one or multiple notice PDFs, processes each through the adaptive
    extraction and cleaning pipeline, and generates grounded summaries.
    """
    if not files:
        raise HTTPException(
            status_code=400,
            detail="कृपया कम्तीमा एउटा PDF फाइल अपलोड गर्नुहोस्।"
        )

    processed_documents = []

    for file in files:
        filename = file.filename or "unknown.pdf"

        # 1. Validate file extension
        if not filename.lower().endswith(".pdf"):
            processed_documents.append({
                "filename": filename,
                "success": False,
                "error": "फाइल मान्य PDF होइन। केवल .pdf फाइलहरू मात्र समर्थित छन्।"
            })
            await file.close()
            continue

        # 2. Read file content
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

            # 3. Extraction & Cleaning (Direct or OCR)
            extract_result = extract_text_from_pdf(temp_path)

            if not extract_result["success"]:
                processed_documents.append({
                    "filename": filename,
                    "success": False,
                    "error": extract_result["message"]
                })
                continue

            extracted_text = extract_result["text"]

            # 4. Grounded Summarization via Gemini
            summary_result = generate_nepali_summary(extracted_text)

            if not summary_result["success"]:
                processed_documents.append({
                    "filename": filename,
                    "success": False,
                    "error": summary_result["message"]
                })
                continue

            # Successfully processed
            processed_documents.append({
                "filename": filename,
                "success": True,
                "total_pages": len(extract_result["pages"]),
                "summary": summary_result["summary"],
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

    # If all files failed, return 422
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
