"""Use the same public email addresses in the PDF generators and the website."""
import json
from pathlib import Path

EMAILS = json.loads(
    (Path(__file__).resolve().parents[1] / 'src' / 'data' / 'contact-emails.json').read_text(encoding='utf-8')
)
