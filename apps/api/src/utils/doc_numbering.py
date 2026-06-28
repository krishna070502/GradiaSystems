from datetime import datetime, timezone


def format_document_number(pattern: str, prefix: str, number: int) -> str:
    """Render a document-number pattern.

    Supported tokens: {PREFIX}, {YEAR}, {YY}, {MONTH}, {NUM} (with format specs
    like {NUM:04d}).
    """
    now = datetime.now(timezone.utc)
    context = {
        "PREFIX": prefix,
        "YEAR": now.year,
        "YY": now.strftime("%y"),
        "MONTH": now.strftime("%m"),
        "NUM": number,
    }
    try:
        return pattern.format(**context)
    except (KeyError, ValueError):
        return f"{prefix}-{now.year}-{number:04d}"
