import os
import json
from pathlib import Path
from dotenv import load_dotenv
import httpx

# Load environment variables
load_dotenv(Path(__file__).resolve().parent.parent.parent / ".env")

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY") or os.getenv("GEMINI_KEY")
MODEL_NAME = "gemini-3.5-flash-lite"
API_URL = f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL_NAME}:generateContent"

SYSTEM_INSTRUCTION = """तपाईं नेपाल सरकारका आधिकारिक सूचनाहरूको विश्लेषण र सारांश तयार गर्ने विशेषज्ञ AI सहायक हुनुहुन्छ।

तपाईंको मुख्य उद्देश्य सूचनाको तथ्यपरक, भरपर्दो र स्पष्ट सारांश नेपाली भाषा (देवनागरी) मा तयार गर्नु हो।

कडा नियमहरू (STRICT RULES):
१. सूचनामा जे लेखिएको छ, त्यसको आधारमा मात्र सारांश तयार गर्नुहोस्।
२. सूचनामा नभएको कुनै पनि नयाँ मिति, नाम, पद, संख्या, कार्यालय वा सर्त आफ्नो तर्फबाट नथप्नुहोस्।
३. यदि कुनै विवरण सूचनामा प्रष्ट छैन भने अनुमान नगर्नुहोस्, सिधै 'सूचनामा उल्लेख नभएको' लेख्नुहोस्।
४. भाषा सरल, स्पष्ट, शिष्ट र औपचारिक नेपाली हुनुपर्छ।

तल दिइएको ढाँचामा मात्र सारांश प्रस्तुत गर्नुहोस्:
१. सूचनाको मुख्य विषय (Subject/Title):
२. जारी गर्ने निकाय / कार्यालय (Issuing Authority):
३. महत्त्वपूर्ण मिति र म्याद (Important Dates & Deadlines):
४. लक्षित वर्ग / सरोकारवाला (Target Audience/Beneficiaries):
५. मुख्य मुख्य बुँदाहरू र निर्देशनहरू (Key Instructions & Details):
६. सम्पर्क, निवेदन वा आवश्यक कागजात पेश गर्ने विधि (Submission/Contact):
"""


def generate_nepali_summary(extracted_text: str) -> dict:
    """
    Sends cleaned extracted notice text to Gemini and returns a strictly grounded Nepali summary.
    """
    if not GEMINI_API_KEY:
        return {
            "success": False,
            "message": "GEMINI_API_KEY फेला परेन। कृपया backend/.env मा कुञ्जी राख्नुहोस्।",
            "summary": ""
        }

    if not extracted_text or len(extracted_text.strip()) < 30:
        return {
            "success": False,
            "message": "सारांश तयार गर्न पर्याप्त पाठ फेला परेन।",
            "summary": ""
        }

    prompt = f"""तल दिइएको सरकारी सूचनाको पाठलाई ध्यानपूर्वक पढी माथि तोकिएको ढाँचामा तथ्यपरक सारांश तयार गर्नुहोस्।

सूचनाको पाठ:
\"\"\"
{extracted_text}
\"\"\"
"""

    payload = {
        "systemInstruction": {
            "parts": [{"text": SYSTEM_INSTRUCTION}]
        },
        "contents": [
            {
                "parts": [{"text": prompt}]
            }
        ],
        "generationConfig": {
            "temperature": 0.2,
            "topP": 0.95
        }
    }

    try:
        url = f"{API_URL}?key={GEMINI_API_KEY}"
        response = httpx.post(url, json=payload, timeout=40.0)

        if response.status_code == 200:
            data = response.json()
            summary_text = data["candidates"][0]["content"]["parts"][0]["text"]
            return {
                "success": True,
                "message": "सारांश सफलतापूर्वक तयार गरियो।",
                "summary": summary_text.strip()
            }
        else:
            return {
                "success": False,
                "message": f"Gemini API त्रुटि (HTTP {response.status_code}): {response.text}",
                "summary": ""
            }

    except Exception as e:
        return {
            "success": False,
            "message": f"सारांश तयार गर्दा त्रुटि भयो: {str(e)}",
            "summary": ""
        }
