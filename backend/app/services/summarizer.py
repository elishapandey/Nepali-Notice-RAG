import os
import re
from pathlib import Path
from dotenv import load_dotenv
import httpx

# Load environment variables
load_dotenv(Path(__file__).resolve().parent.parent.parent / ".env")

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY") or os.getenv("GEMINI_KEY")
MODEL_NAME = "gemini-3.5-flash-lite"
API_URL = f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL_NAME}:generateContent"

SYSTEM_INSTRUCTION = """तपाईं नेपाल सरकारका आधिकारिक सूचनाहरूको विश्लेषण, सारांश तथा प्रश्नोत्तरी तयार गर्ने विशेषज्ञ AI सहायक हुनुहुन्छ।

तपाईंको काम:
१. सूचनाको तथ्यपरक, भरपर्दो र स्पष्ट सारांश तोकिएको ढाँचामा तयार गर्नुहोस्।
२. सूचनाको आधारमा नागरिक, सेवाग्राही वा कर्मचारीहरूले सोध्न सक्ने ३ देखि ४ वटा महत्त्वपूर्ण, सान्दर्भिक प्रश्नहरू (Suggested Questions) तयार गर्नुहोस्।

कडा नियमहरू (STRICT RULES):
१. सूचनामा जे लेखिएको छ, त्यसको आधारमा मात्र सारांश र प्रश्नहरू बनाउनुहोस्। कुनै पनि काल्पनिक विवरण नथप्नुहोस्।
२. यदि कुनै विवरण सूचनामा छैन भने 'सूचनामा उल्लेख नभएको' लेख्नुहोस्।

उत्तरको ढाँचा निम्न अनुसार हुनुपर्छ:
===SUMMARY===
१. सूचनाको मुख्य विषय (Subject/Title):
२. जारी गर्ने निकाय / कार्यालय (Issuing Authority):
३. महत्त्वपूर्ण मिति र म्याद (Important Dates & Deadlines):
४. लक्षित वर्ग / सरोकारवाला (Target Audience/Beneficiaries):
५. मुख्य मुख्य बुँदाहरू र निर्देशनहरू (Key Instructions & Details):
६. सम्पर्क, निवेदन वा आवश्यक कागजात पेश गर्ने विधि (Submission/Contact):
===QUESTIONS===
- [पहिलो सान्दर्भिक प्रश्न]
- [दोस्रो सान्दर्भिक प्रश्न]
- [तेस्रो सान्दर्भिक प्रश्न]
- [चौथो सान्दर्भिक प्रश्न]
"""


def parse_gemini_output(raw_text: str) -> dict:
    """
    Parses the combined Gemini output into summary and suggested questions.
    """
    summary = raw_text.strip()
    questions = []

    if "===QUESTIONS===" in raw_text:
        parts = raw_text.split("===QUESTIONS===")
        summary_part = parts[0].replace("===SUMMARY===", "").strip()
        questions_part = parts[1].strip()

        summary = summary_part

        # Extract bulleted questions
        for line in questions_part.splitlines():
            line_clean = line.strip().lstrip("-*•1234. ").strip()
            if line_clean and len(line_clean) > 8 and "?" in line_clean or "हो" in line_clean or "छ" in line_clean or "क" in line_clean:
                questions.append(line_clean)

    # Fallback default questions if none were extracted
    if not questions:
        questions = [
            "यस सूचनाको मुख्य विषय के हो?",
            "निवेदन वा प्रस्ताव पेश गर्ने अन्तिम म्याद कहिलेसम्म हो?",
            "सम्पर्क व्यक्ति र आवश्यक कागजात के-के हुन्?"
        ]

    return {
        "summary": summary,
        "suggested_questions": questions[:4]
    }


def generate_nepali_summary(extracted_text: str) -> dict:
    """
    Sends cleaned extracted notice text to Gemini and returns:
    1. Strictly grounded Nepali summary
    2. Document-specific suggested questions
    """
    if not GEMINI_API_KEY:
        return {
            "success": False,
            "message": "GEMINI_API_KEY फेला परेन। कृपया backend/.env मा कुञ्जी राख्नुहोस्।",
            "summary": "",
            "suggested_questions": []
        }

    if not extracted_text or len(extracted_text.strip()) < 30:
        return {
            "success": False,
            "message": "सारांश तयार गर्न पर्याप्त पाठ फेला परेन।",
            "summary": "",
            "suggested_questions": []
        }

    prompt = f"""तल दिइएको सरकारी सूचनाको पाठलाई ध्यानपूर्वक पढी माथि तोकिएको ढाँचामा सारांश र ३ देखि ४ वटा मुख्य प्रश्नहरू तयार गर्नुहोस्।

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
            raw_text = data["candidates"][0]["content"]["parts"][0]["text"]
            parsed = parse_gemini_output(raw_text)

            return {
                "success": True,
                "message": "सारांश र प्रश्नहरू सफलतापूर्वक तयार गरियो।",
                "summary": parsed["summary"],
                "suggested_questions": parsed["suggested_questions"]
            }
        else:
            return {
                "success": False,
                "message": f"Gemini API त्रुटि (HTTP {response.status_code}): {response.text}",
                "summary": "",
                "suggested_questions": []
            }

    except Exception as e:
        return {
            "success": False,
            "message": f"सारांश तयार गर्दा त्रुटि भयो: {str(e)}",
            "summary": "",
            "suggested_questions": []
        }
