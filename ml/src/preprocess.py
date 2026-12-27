import html
import re
from urllib.parse import urlsplit


TOKEN_REPLACEMENTS = (
    (re.compile(r"https?://\S+", re.IGNORECASE), "<URL>"),
    (re.compile(r"\b[\w.-]+@[\w.-]+\.\w+\b"), "<EMAIL>"),
    (re.compile(r"\b\d{1,3}(?:\.\d{1,3}){3}\b"), "<IP>"),
    (re.compile(r"\b\d{1,4}[/-]\d{1,2}[/-]\d{1,4}\b"), "<DATE>"),
)


def clean_text(value):
    if value is None:
        return ""
    text = html.unescape(str(value))
    text = re.sub(r"<[^>]+>", " ", text)
    for pattern, replacement in TOKEN_REPLACEMENTS:
        text = pattern.sub(replacement, text)
    text = re.sub(r"[\r\n\t]+", " ", text)
    text = re.sub(r"\s+", " ", text)
    return text.strip()


def build_text(row):
    title = clean_text(row.get("title", row.get("summary", "")))
    description = clean_text(row.get("description", ""))
    return f"{title} {title} {description}".strip()
