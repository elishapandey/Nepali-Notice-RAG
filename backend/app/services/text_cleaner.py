import re
import unicodedata


def clean_nepali_text(text: str) -> str:
    """
    Comprehensive cleaner and normalizer for Nepali OCR and digital PDF extractions:
    1. Strips header graphic/emblem noise lines.
    2. Removes table grid noise and trailing pipes.
    3. Normalizes Devanagari full stops (danda ।) and spacing.
    4. Applies Unicode NFKC normalization.
    """
    if not text:
        return ""

    # 1. Unicode Canonical Normalization (NFKC)
    text = unicodedata.normalize("NFKC", text)

    # 2. Replace invisible and non-standard spacing characters
    text = text.replace("\u200b", "").replace("\u200c", "").replace("\u200d", "")
    text = text.replace("\xa0", " ").replace("\t", " ")

    lines = text.splitlines()
    cleaned_lines = []
    header_passed = False

    for line in lines:
        line_str = line.strip()

        if not line_str:
            continue

        devanagari_count = sum(1 for c in line_str if 0x0900 <= ord(c) <= 0x097F)

        # Skip top graphic noise before the first meaningful Devanagari line
        if not header_passed:
            # Official headings always have at least 6 Devanagari characters
            if devanagari_count < 6:
                continue
            header_passed = True

        # 3. Clean table artifacts
        # Replace multiple consecutive pipes with a single separator
        line_str = re.sub(r"\|(?:\s*\|)+", "|", line_str)
        line_str = re.sub(r"[-_=~]{3,}", "", line_str)

        # Remove leading and trailing pipes from table row lines
        line_str = re.sub(r"^\|\s*", "", line_str)
        line_str = re.sub(r"\s*\|$", " ।", line_str)

        # Convert ASCII pipe used as a Nepali full stop into Devanagari danda (।)
        line_str = re.sub(r"(\S)\s*\|\s*", r"\1 । ", line_str)

        # 4. Standardize spacing around colons and punctuation
        line_str = re.sub(r"\s*([:ः])\s*", r"\1 ", line_str)
        line_str = re.sub(r"\s+([।?,])", r"\1", line_str)

        # Collapse multiple spaces into one
        line_str = re.sub(r"[ ]{2,}", " ", line_str).strip()

        if line_str:
            cleaned_lines.append(line_str)

    # 5. Join cleaned lines
    result = "\n".join(cleaned_lines)

    # Remove more than 2 consecutive newlines
    result = re.sub(r"\n{3,}", "\n\n", result)

    return result.strip()
