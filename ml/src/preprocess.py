from issueflow_text import build_text as shared_build_text, clean_text


def build_text(row):
    title = clean_text(row.get("title", row.get("summary", "")))
    description = clean_text(row.get("description", ""))
    return shared_build_text(title, description)
