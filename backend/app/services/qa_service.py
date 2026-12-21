import os
from pathlib import Path
from typing import List, Dict, Any
from dotenv import load_dotenv
import httpx

# Load environment variables
load_dotenv(Path(__file__).resolve().parent.parent.parent / ".env")

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY") or os.getenv("GEMINI_KEY")
MODEL_NAME = "gemini-3.5-flash-lite"
API_URL = f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL_NAME}:generateContent"

QA_SYSTEM_PROMPT = """तपाईं नेपाल सरकारको आधिकारिक सूचना सम्बन्धी भरपर्दो प्रश्नोत्तर (Q&A) सहायक हुनुहुन्छ।

तपाईंको काम प्रयोगकर्ताले सोधेको प्रश्नको उत्तर तल दिइएको सूचनाको पाठको आधारमा मात्र दिनु हो।

कडा नियमहरू (STRICT RULES):
१. उत्तर शतप्रतिशत दिइएको सूचनाको आधारमा मात्र हुनुपर्छ।
२. सूचनामा नभएको कुनै पनि कुरा अनुमान वा कल्पना गरेर नलेख्नुहोस्।
३. यदि सोधिएको प्रश्नको उत्तर सूचनामा प्रष्ट उल्लेख छैन भने सिधै भन्नुहोस्:
   "यस सूचनामा यसबारे कुनै जानकारी उल्लेख गरिएको छैन।"
४. उत्तरको अन्त्यमा यो जानकारी कुन पृष्ठ (Page) बाट लिइएको हो, त्यो प्रष्ट खुलाउनुहोस्। जस्तै: `[स्रोत: पृष्ठ १]` वा `[स्रोत: पृष्ठ २]`।
५. भाषा शिष्ट, सरल र शुद्ध नेपाली हुनुपर्छ।
"""


def answer_notice_question(question: str, pages: List[Dict[str, Any]], extracted_text: str = "") -> dict:
    """
    Answers user questions strictly using the provided notice content with page-level citations.
    """
    if not GEMINI_API_KEY:
        return {
            "success": False,
            "message": "GEMINI_API_KEY फेला परेन।",
            "answer": ""
        }

    if not question.strip():
        return {
            "success": False,
            "message": "कृपया प्रश्न लेख्नुहोस्।",
            "answer": ""
        }

    # Format document context with page markers
    context_blocks = []
    if pages:
        for p in pages:
            page_num = p.get("page", 1)
            page_content = p.get("text", "").strip()
            if page_content:
                context_blocks.append(f"--- पृष्ठ {page_num} सुरु ---\n{page_content}\n--- पृष्ठ {page_num} समाप्त ---")
        document_context = "\n\n".join(context_blocks)
    else:
        document_context = extracted_text.strip()

    if not document_context:
        return {
            "success": False,
            "message": "सूचनाको पाठ फेला परेन।",
            "answer": ""
        }

    prompt = f"""तल दिइएको सरकारी सूचनाको पाठलाई अध्ययन गरी प्रयोगकर्ताको प्रश्नको उत्तर दिनुहोस्।

सूचनाको पाठ:
\"\"\"
{document_context}
\"\"\"

प्रयोगकर्ताको प्रश्न: {question.strip()}
"""

    payload = {
        "systemInstruction": {
            "parts": [{"text": QA_SYSTEM_PROMPT}]
        },
        "contents": [
            {
                "parts": [{"text": prompt}]
            }
        ],
        "generationConfig": {
            "temperature": 0.1,  # Low temperature for strict factual adherence
            "topP": 0.95
        }
    }

    try:
        url = f"{API_URL}?key={GEMINI_API_KEY}"
        response = httpx.post(url, json=payload, timeout=30.0)

        if response.status_code == 200:
            data = response.json()
            answer_text = data["candidates"][0]["content"]["parts"][0]["text"]
            return {
                "success": True,
                "question": question,
                "answer": answer_text.strip()
            }
        else:
            return {
                "success": False,
                "message": f"Gemini API त्रुटि (HTTP {response.status_code}): {response.text}",
                "answer": ""
            }

    except Exception as e:
        return {
            "success": False,
            "message": f"प्रश्नोत्तरमा त्रुटि भयो: {str(e)}",
            "answer": ""
        }
