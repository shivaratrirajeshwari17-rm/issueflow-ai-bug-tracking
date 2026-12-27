import html
import re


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
    placeholders = {
        "<URL>": "__ISSUEFLOW_URL__",
        "<EMAIL>": "__ISSUEFLOW_EMAIL__",
        "<IP>": "__ISSUEFLOW_IP__",
        "<DATE>": "__ISSUEFLOW_DATE__",
    }
    for placeholder, sentinel in placeholders.items():
        text = text.replace(placeholder, sentinel)
    text = re.sub(r"<[^>]+>", " ", text)
    for pattern, replacement in TOKEN_REPLACEMENTS:
        text = pattern.sub(replacement, text)
    text = re.sub(r"[\r\n\t]+", " ", text)
    text = re.sub(r"\s+", " ", text)
    for placeholder, sentinel in placeholders.items():
        text = text.replace(sentinel, placeholder)
    return text.strip()


def build_text(title, description="", steps=None):
    title_text = clean_text(title)
    description_text = clean_text(description)
    steps_text = clean_text("\n".join(str(step) for step in (steps or [])))
    return f"{title_text} {title_text} {description_text} {steps_text}".strip()
