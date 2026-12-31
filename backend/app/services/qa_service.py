import os
from pathlib import Path
from typing import Any, Dict, List
from dotenv import load_dotenv
import httpx

# Load environment variables
load_dotenv(Path(__file__).resolve().parent.parent.parent / ".env")

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY") or os.getenv("GEMINI_KEY")
MODEL_NAME = "gemini-3.5-flash-lite"
API_URL = f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL_NAME}:generateContent"

QA_SYSTEM_PROMPT = """तपाईं नेपाल सरकारको आधिकारिक सूचना सम्बन्धी भरपर्दो प्रश्नोत्तर (Q&A) सहायक हुनुहुन्छ।

तपाईंको काम प्रयोगकर्ताले सोधेको प्रश्नको उत्तर तल दिइएको सूचनाको पाठको आधारमा मात्र दिनु हो।

नियमहरू:
१. उत्तर सूचनामा दिइएको तथ्यको आधारमा मात्र दिनुहोस्। काल्पनिक कुरा नथप्नुहोस्।
२. सूचनामा उल्लेख भएका सर्तहरू, अपवादहरू (जस्तै 'बाहेक', 'छुटाइएका', 'सम्बन्धित') लाई प्रश्नको सन्दर्भ अनुसार बुझेर स्पष्ट उत्तर दिनुहोस्।
३. यदि सोधिएको प्रश्नको विषयमा सूचनामा साँच्चिकै कुनै पनि उल्लेख छैन भने मात्र "यस सूचनामा यसबारे कुनै जानकारी उल्लेख गरिएको छैन।" भन्नुहोस्।
४. उत्तरको अन्त्यमा स्रोत पृष्ठ खुलाउनुहोस्, जस्तै: `[स्रोत: पृष्ठ १]`।
"""


def answer_notice_question(
    question: str,
    pages: List[Dict[str, Any]],
    extracted_text: str = "",
    is_regeneration: bool = False,
) -> dict:
  if not GEMINI_API_KEY:
    return {
        "success": False,
        "message": "GEMINI_API_KEY फेला परेन।",
        "answer": "",
    }

  if not question.strip():
    return {"success": False, "message": "कृपया प्रश्न लेख्नुहोस्।", "answer": ""}

  # Build document context with page markers
  context_blocks = []
  if pages:
    for p in pages:
      page_num = p.get("page", 1)
      page_content = p.get("text", "").strip()
      if page_content:
        context_blocks.append(
            f"--- पृष्ठ {page_num} सुरु ---\n{page_content}\n--- पृष्ठ"
            f" {page_num} समाप्त ---"
        )
    document_context = "\n\n".join(context_blocks)
  else:
    document_context = extracted_text.strip()

  regen_instruction = ""
  if is_regeneration:
    regen_instruction = "\n\nनोट: प्रयोगकर्ता अघिल्लो उत्तरबाट पूर्ण सन्तुष्ट नभएकाले कृपया यस प्रश्नको उत्तर फरक शब्द चयन, थप सरल, र बुँदागत रूपमा प्रष्ट पारेर दिनुहोस् तर तथ्य परिवर्तन नगर्नुहोस्।"

  prompt = f"""तल दिइएको सरकारी सूचनाको पाठलाई अध्ययन गरी प्रयोगकर्ताको प्रश्नको उत्तर दिनुहोस्।

सूचनाको पाठ:
\"\"\"
{document_context}
\"\"\"

प्रयोगकर्ताको प्रश्न: {question.strip()}{regen_instruction}
"""

  payload = {
      "systemInstruction": {"parts": [{"text": QA_SYSTEM_PROMPT}]},
      "contents": [{"parts": [{"text": prompt}]}],
      "generationConfig": {
          # Use 0.7 for diverse alternative wording on regeneration, 0.1 for first answer
          "temperature": 0.7 if is_regeneration else 0.15,
          "topP": 0.95,
      },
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
          "answer": answer_text.strip(),
      }
    else:
      return {
          "success": False,
          "message": f"Gemini API त्रुटि: {response.text}",
          "answer": "",
      }
  except Exception as e:
    return {
        "success": False,
        "message": f"प्रश्नोत्तरमा त्रुटि भयो: {str(e)}",
        "answer": "",
    }