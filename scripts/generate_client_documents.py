from __future__ import annotations

from pathlib import Path
from typing import Iterable

from reportlab.lib import colors
from reportlab.lib.colors import Color, HexColor
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas
from reportlab.pdfbase.acroform import AcroForm

from contact_emails import EMAILS

OUT_DIR = Path(__file__).resolve().parents[1] / 'public' / 'documents'
OUT_DIR.mkdir(parents=True, exist_ok=True)

PAGE_W, PAGE_H = letter
M = 42
CONTENT_W = PAGE_W - 2 * M
CORAL = HexColor('#FF6843')
DARK = HexColor('#0D1217')
MID = HexColor('#36414A')
LIGHT = HexColor('#E8ECEF')
PALE = HexColor('#F6F7F8')
TEXT = HexColor('#161A1D')
MUTED = HexColor('#5B646B')
WHITE = colors.white


def wrap_text(c: canvas.Canvas, text: str, x: float, y: float, max_width: float,
              font='Helvetica', size=8.5, leading=11, color=TEXT) -> float:
    c.setFont(font, size)
    c.setFillColor(color)
    words = text.split()
    line = ''
    lines: list[str] = []
    for word in words:
        trial = word if not line else f'{line} {word}'
        if c.stringWidth(trial, font, size) <= max_width:
            line = trial
        else:
            if line:
                lines.append(line)
            line = word
    if line:
        lines.append(line)
    for ln in lines:
        c.drawString(x, y, ln)
        y -= leading
    return y


def draw_header(c: canvas.Canvas, doc_title: str, doc_subtitle: str, page_num: int, total_pages: int, email: str) -> None:
    c.setFillColor(DARK)
    c.rect(0, PAGE_H - 74, PAGE_W, 74, stroke=0, fill=1)
    c.setFillColor(CORAL)
    c.rect(0, PAGE_H - 78, PAGE_W, 4, stroke=0, fill=1)
    c.setFillColor(WHITE)
    c.setFont('Helvetica-Bold', 17)
    c.drawString(M, PAGE_H - 34, 'DJ PHELIX')
    c.setFont('Helvetica', 8)
    c.setFillColor(HexColor('#C9D1D6'))
    c.drawString(M, PAGE_H - 50, f'djphelix.com  |  {email}')
    c.setFillColor(WHITE)
    c.setFont('Helvetica-Bold', 12.5)
    c.drawRightString(PAGE_W - M, PAGE_H - 33, doc_title)
    c.setFont('Helvetica', 7.5)
    c.setFillColor(HexColor('#C9D1D6'))
    c.drawRightString(PAGE_W - M, PAGE_H - 49, doc_subtitle)
    c.setFont('Helvetica', 7)
    c.drawRightString(PAGE_W - M, PAGE_H - 62, f'Page {page_num} of {total_pages}')


def draw_footer(c: canvas.Canvas, revision: str) -> None:
    c.setStrokeColor(LIGHT)
    c.line(M, 25, PAGE_W - M, 25)
    c.setFillColor(MUTED)
    c.setFont('Helvetica', 6.8)
    c.drawString(M, 14, revision)
    c.drawRightString(PAGE_W - M, 14, 'Public fillable PDF - save a copy before completing')


def section_bar(c: canvas.Canvas, y: float, number: str, title: str) -> float:
    c.setFillColor(DARK)
    c.roundRect(M, y - 19, CONTENT_W, 22, 2, stroke=0, fill=1)
    c.setFillColor(CORAL)
    c.setFont('Helvetica-Bold', 8)
    c.drawString(M + 10, y - 12, number)
    c.setFillColor(WHITE)
    c.setFont('Helvetica-Bold', 9)
    c.drawString(M + 38, y - 12, title.upper())
    return y - 29


def label(c: canvas.Canvas, text: str, x: float, y: float, size: float = 7.5, color=MUTED) -> None:
    c.setFillColor(color)
    c.setFont('Helvetica-Bold', size)
    c.drawString(x, y, text)


def text_field(c: canvas.Canvas, name: str, x: float, y: float, w: float, h: float = 18,
               tooltip: str | None = None, multiline: bool = False, value: str = '',
               font_size: float = 8.5, required: bool = False) -> None:
    flags: list[str] = []
    if multiline:
        flags.append('multiline')
    if required:
        flags.append('required')
    c.acroForm.textfield(
        name=name,
        tooltip=tooltip or name,
        x=x,
        y=y,
        width=w,
        height=h,
        value=value,
        borderColor=HexColor('#AAB3B9'),
        fillColor=WHITE,
        textColor=TEXT,
        borderWidth=0.7,
        borderStyle='solid',
        forceBorder=True,
        fontName='Helvetica',
        fontSize=font_size,
        fieldFlags=' '.join(flags),
        maxlen=3000 if multiline else 250,
    )


def labeled_field(c: canvas.Canvas, label_text: str, name: str, x: float, y_top: float, w: float,
                  h: float = 18, multiline: bool = False, value: str = '', required: bool = False,
                  font_size: float = 8.5) -> float:
    label(c, label_text, x, y_top)
    y = y_top - h - 5
    text_field(c, name, x, y, w, h, label_text, multiline, value, font_size, required)
    return y


def checkbox(c: canvas.Canvas, name: str, text: str, x: float, y: float, checked: bool = False,
             font_size: float = 7.6) -> None:
    c.acroForm.checkbox(
        name=name,
        tooltip=text,
        x=x,
        y=y - 2,
        size=11,
        checked=checked,
        buttonStyle='check',
        borderWidth=0.7,
        borderColor=HexColor('#8D979E'),
        fillColor=WHITE,
        textColor=CORAL,
        forceBorder=True,
    )
    c.setFillColor(TEXT)
    c.setFont('Helvetica', font_size)
    c.drawString(x + 16, y, text)


def callout(c: canvas.Canvas, y_top: float, title: str, body: str, height: float = 50) -> float:
    c.setFillColor(PALE)
    c.setStrokeColor(LIGHT)
    c.roundRect(M, y_top - height, CONTENT_W, height, 4, stroke=1, fill=1)
    c.setFillColor(CORAL)
    c.setFont('Helvetica-Bold', 8)
    c.drawString(M + 12, y_top - 16, title.upper())
    wrap_text(c, body, M + 12, y_top - 29, CONTENT_W - 24, size=7.4, leading=9, color=MUTED)
    return y_top - height - 10


def paragraph(c: canvas.Canvas, heading: str, body: str, x: float, y: float, width: float,
              number: str | None = None) -> float:
    c.setFillColor(TEXT)
    c.setFont('Helvetica-Bold', 8)
    prefix = f'{number}. ' if number else ''
    c.drawString(x, y, prefix + heading)
    return wrap_text(c, body, x, y - 12, width, size=7.2, leading=9, color=MUTED) - 4


def signature_block(c: canvas.Canvas, prefix: str, heading: str, x: float, y: float, w: float) -> None:
    c.setFillColor(PALE)
    c.setStrokeColor(LIGHT)
    c.roundRect(x, y - 122, w, 122, 3, stroke=1, fill=1)
    c.setFillColor(TEXT)
    c.setFont('Helvetica-Bold', 9)
    c.drawString(x + 10, y - 17, heading)
    labeled_field(c, 'Printed / typed name', f'{prefix}_typed_name', x + 10, y - 33, w - 20, 17, required=True)
    labeled_field(c, 'Title / role (optional)', f'{prefix}_title', x + 10, y - 64, w * 0.58 - 14, 17)
    labeled_field(c, 'Date', f'{prefix}_date', x + w * 0.58 + 2, y - 64, w * 0.42 - 12, 17, required=True)
    wrap_text(
        c,
        'Signature: sign after printing or apply an authenticated electronic signature in the final workflow.',
        x + 10,
        y - 101,
        w - 20,
        size=6.0,
        leading=7.0,
        color=MUTED,
    )
    c.setStrokeColor(HexColor('#8D979E'))
    c.line(x + 10, y - 115, x + w - 10, y - 115)


def create_agreement(path: Path) -> None:
    c = canvas.Canvas(str(path), pagesize=letter)
    c.setTitle('DJ Phelix Event Entertainment Service Agreement Template')
    c.setAuthor('DJ Phelix')
    c.setSubject('Fillable public planning and contract template for DJ event services')
    total = 4
    revision = 'Template revision 2026-12-16 | Review with qualified Massachusetts counsel before production use'

    # Page 1
    draw_header(c, 'EVENT ENTERTAINMENT SERVICE AGREEMENT', 'Fillable planning and review template', 1, total, EMAILS['business'])
    y = PAGE_H - 96
    y = callout(c, y, 'Important status',
        'This public form is a planning and review template. It is not an active agreement until all blanks are completed, the final terms are reviewed, and both parties intentionally accept the same final version. Do not enter tax IDs, banking details, or sensitive personal information.', 58)
    y = section_bar(c, y, '01', 'Agreement and client information')
    col_gap = 12
    col = (CONTENT_W - col_gap) / 2
    labeled_field(c, 'Agreement date', 'agreement_date', M, y, col * 0.45, required=True)
    labeled_field(c, 'Agreement / event reference', 'agreement_reference', M + col * 0.45 + 8, y, col * 0.55 - 8)
    labeled_field(c, 'Client legal name', 'client_legal_name', M + col + col_gap, y, col, required=True)
    y -= 36
    labeled_field(c, 'Client organization / company (optional)', 'client_organization', M, y, col)
    labeled_field(c, 'Primary email', 'client_email', M + col + col_gap, y, col, required=True)
    y -= 36
    labeled_field(c, 'Primary phone', 'client_phone', M, y, col)
    labeled_field(c, 'Billing / mailing address', 'client_billing_address', M + col + col_gap, y, col)
    y -= 43
    y = section_bar(c, y, '02', 'Event details')
    labeled_field(c, 'Event name / type', 'event_name_type', M, y, col, required=True)
    labeled_field(c, 'Event date', 'event_date', M + col + col_gap, y, col * 0.45, required=True)
    labeled_field(c, 'Estimated guest count', 'guest_count', M + col + col_gap + col * 0.45 + 8, y, col * 0.55 - 8)
    y -= 36
    labeled_field(c, 'Venue name', 'venue_name', M, y, col, required=True)
    labeled_field(c, 'Venue full address', 'venue_address', M + col + col_gap, y, col, required=True)
    y -= 36
    labeled_field(c, 'Venue contact name', 'venue_contact_name', M, y, col)
    labeled_field(c, 'Venue contact phone / email', 'venue_contact_details', M + col + col_gap, y, col)
    y -= 38
    label(c, 'Event setting (select all that apply)', M, y)
    checkbox(c, 'setting_indoor', 'Indoor', M, y - 18)
    checkbox(c, 'setting_outdoor', 'Outdoor', M + 90, y - 18)
    checkbox(c, 'setting_multiple', 'Multiple locations / rooms', M + 180, y - 18)
    checkbox(c, 'setting_public', 'Public venue', M + 340, y - 18)
    y -= 49
    labeled_field(c, 'Client onsite contact', 'onsite_contact_name', M, y, col)
    labeled_field(c, 'Onsite contact phone', 'onsite_contact_phone', M + col + col_gap, y, col)
    y -= 43
    y = section_bar(c, y, '03', 'Schedule and access')
    w4 = (CONTENT_W - 3 * 8) / 4
    for i, (lbl, nm) in enumerate([
        ('Load-in / access time', 'loadin_time'), ('Setup complete by', 'setup_complete_time'),
        ('Performance start', 'performance_start'), ('Performance end', 'performance_end')]):
        labeled_field(c, lbl, nm, M + i * (w4 + 8), y, w4, required=i in (2, 3))
    y -= 38
    labeled_field(c, 'Breakdown / load-out deadline', 'loadout_deadline', M, y, col)
    labeled_field(c, 'Access, parking, stairs, elevator, or security notes', 'access_notes', M + col + col_gap, y, col, 32, multiline=True)
    draw_footer(c, revision)
    c.showPage()

    # Page 2
    draw_header(c, 'EVENT ENTERTAINMENT SERVICE AGREEMENT', 'Services and financial terms', 2, total, EMAILS['business'])
    y = PAGE_H - 96
    y = section_bar(c, y, '04', 'Requested services - subject to final confirmation')
    left = M
    right = M + CONTENT_W / 2
    services_left = [
        ('service_dj', 'DJ performance'), ('service_mc', 'MC / announcements'),
        ('service_reception_sound', 'Reception sound system'), ('service_wireless_mic', 'Wireless microphone(s)'),
        ('service_dance_lighting', 'Dance-floor lighting'), ('service_uplighting', 'Uplighting request'),
    ]
    services_right = [
        ('service_ceremony_audio', 'Ceremony audio'), ('service_cocktail_audio', 'Cocktail-hour audio'),
        ('service_dinner_audio', 'Dinner / background music'), ('service_extra_zone', 'Additional audio zone'),
        ('service_special_equipment', 'Special equipment request'), ('service_other', 'Other service / production request'),
    ]
    for idx, item in enumerate(services_left):
        checkbox(c, item[0], item[1], left, y - 18 - idx * 22)
    for idx, item in enumerate(services_right):
        checkbox(c, item[0], item[1], right, y - 18 - idx * 22)
    y -= 151
    labeled_field(c, 'Locations, quantities, or service notes', 'service_notes', M, y, CONTENT_W, 44, multiline=True)
    y -= 66
    y = section_bar(c, y, '05', 'Fees, retainer, balance, and overtime')
    w3 = (CONTENT_W - 2 * 10) / 3
    for i, (lbl, nm) in enumerate([
        ('Total service fee', 'total_fee'), ('Retainer / deposit', 'retainer_amount'), ('Retainer due date', 'retainer_due_date')]):
        labeled_field(c, lbl, nm, M + i * (w3 + 10), y, w3)
    y -= 38
    for i, (lbl, nm) in enumerate([
        ('Remaining balance', 'balance_amount'), ('Balance due date', 'balance_due_date'), ('Accepted payment method(s)', 'payment_methods')]):
        labeled_field(c, lbl, nm, M + i * (w3 + 10), y, w3)
    y -= 38
    for i, (lbl, nm) in enumerate([
        ('Overtime rate', 'overtime_rate'), ('Minimum overtime increment', 'overtime_increment'), ('Travel / parking / other fee', 'additional_fees')]):
        labeled_field(c, lbl, nm, M + i * (w3 + 10), y, w3)
    y -= 43
    y = section_bar(c, y, '06', 'Cancellation and rescheduling choices')
    labeled_field(c, 'Client cancellation notice requirement (days)', 'cancellation_notice_days', M, y, w3)
    label(c, 'Retainer treatment (select one in the final agreement)', M + w3 + 10, y)
    checkbox(c, 'retainer_nonrefundable', 'Nonrefundable', M + w3 + 10, y - 19)
    checkbox(c, 'retainer_refundable', 'Refundable under stated conditions', M + w3 + 115, y - 19)
    y -= 49
    labeled_field(c, 'Cancellation refund / credit terms', 'cancellation_terms', M, y, CONTENT_W, 47, multiline=True)
    y -= 69
    labeled_field(c, 'Rescheduling policy, availability, deadline, and credit terms', 'rescheduling_terms', M, y, CONTENT_W, 47, multiline=True)
    y -= 69
    y = callout(c, y, 'Do not leave policy blanks unresolved',
        'The final agreement should state exactly what happens to the retainer, balance, rescheduling credit, and nonrecoverable expenses. Avoid relying on verbal assumptions.', 46)
    draw_footer(c, revision)
    c.showPage()

    # Page 3
    draw_header(c, 'EVENT ENTERTAINMENT SERVICE AGREEMENT', 'Responsibilities, music, and operating conditions', 3, total, EMAILS['business'])
    y = PAGE_H - 96
    y = section_bar(c, y, '07', 'Client responsibilities and venue readiness')
    responsibilities = [
        ('client_access', 'Provide timely venue access and a clear load-in / load-out path.'),
        ('client_power', 'Confirm safe, grounded electrical power suitable for the approved setup.'),
        ('client_space', 'Provide the agreed setup space and protect equipment from guests and traffic.'),
        ('client_weather', 'Provide weather protection and an approved indoor backup for outdoor work.'),
        ('client_parking', 'Arrange parking, permits, security access, and venue approvals.'),
        ('client_timeline', 'Provide the final timeline, names, pronunciations, and formalities by the agreed deadline.'),
        ('client_contact', 'Designate an authorized onsite decision-maker for schedule and overtime changes.'),
    ]
    for idx, item in enumerate(responsibilities):
        checkbox(c, item[0], item[1], M, y - 18 - idx * 22, font_size=7.25)
    y -= 175
    labeled_field(c, 'Additional client or venue responsibilities', 'additional_client_responsibilities', M, y, CONTENT_W, 38, multiline=True)
    y -= 60
    y = section_bar(c, y, '08', 'Music, MC, and content direction')
    w2 = (CONTENT_W - 12) / 2
    labeled_field(c, 'Final planning / questionnaire due date', 'planning_due_date', M, y, w2)
    labeled_field(c, 'Final must-play / do-not-play list due date', 'music_list_due_date', M + w2 + 12, y, w2)
    y -= 39
    label(c, 'Content and request preferences', M, y)
    checkbox(c, 'content_clean_only', 'Clean / radio edits only', M, y - 18)
    checkbox(c, 'content_explicit_allowed', 'Explicit content may be used when appropriate', M + 145, y - 18)
    checkbox(c, 'guest_requests_yes', 'Guest requests allowed', M + 362, y - 18)
    y -= 44
    labeled_field(c, 'MC announcements, pronunciation, cultural, language, or content notes', 'mc_content_notes', M, y, CONTENT_W, 42, multiline=True)
    y -= 64
    y = section_bar(c, y, '09', 'Operating terms to confirm')
    left_y = y
    y1 = paragraph(c, 'Safety and equipment protection',
        'The service provider may pause or stop work when conditions are unsafe, equipment is threatened, power is unsuitable, or venue requirements are not being followed. The parties should document any material change.', M, left_y, w2 - 5, 'A')
    y1 = paragraph(c, 'Sound limits and venue control',
        'Performance volume and timing remain subject to venue rules, public-safety instructions, and lawful authority. A venue-directed reduction or shutdown does not automatically change the agreed fee unless the final agreement states otherwise.', M, y1, w2 - 5, 'B')
    y2 = paragraph(c, 'Outdoor and weather conditions',
        'Outdoor services require a stable, level, dry, weather-protected area and a practical contingency plan. State the decision deadline and financial outcome for unsafe weather in the final terms.', M + w2 + 12, left_y, w2 - 5, 'C')
    y2 = paragraph(c, 'Schedule changes and overtime',
        'Changes beyond the contracted time require mutual approval. Overtime is subject to availability, venue limits, and the stated rate and billing increment.', M + w2 + 12, y2, w2 - 5, 'D')
    y = min(y1, y2) - 2
    labeled_field(c, 'Force majeure / emergency cancellation outcome agreed by the parties', 'force_majeure_terms', M, y, CONTENT_W, 45, multiline=True)
    draw_footer(c, revision)
    c.showPage()

    # Page 4
    draw_header(c, 'EVENT ENTERTAINMENT SERVICE AGREEMENT', 'Final terms, attachments, and signatures', 4, total, EMAILS['business'])
    y = PAGE_H - 96
    y = section_bar(c, y, '10', 'General agreement provisions')
    clauses = [
        ('Scope and changes', 'Only the services, dates, times, locations, fees, and addenda included in the final accepted version are part of the agreement. Material changes should be made in writing and accepted by both parties.'),
        ('Music and professional discretion', 'Client requests communicate preferences, not a guarantee that every selection will be played. Selections remain subject to timing, audience conditions, venue rules, availability, lawful use, and professional judgment.'),
        ('Delays outside the provider control', 'Delays caused by venue access, client timeline changes, weather, public authority, or conditions outside the service provider control do not automatically extend the contracted end time. State any different treatment in an addendum.'),
        ('Liability and indemnity', 'Any limitation of liability, indemnity obligation, insurance requirement, or damage allocation should be placed in a reviewed addendum rather than assumed from this public template.'),
        ('Entire agreement', 'The final agreement and identified attachments replace prior discussions about the same services. No waiver or amendment is effective unless documented and accepted by the parties.'),
    ]
    for idx, (hd, body) in enumerate(clauses, start=1):
        y = paragraph(c, hd, body, M, y, CONTENT_W, str(idx))
    y -= 2
    w2 = (CONTENT_W - 12) / 2
    labeled_field(c, 'Governing state / jurisdiction', 'governing_state', M, y, w2)
    labeled_field(c, 'County / venue for disputes (if used)', 'governing_county', M + w2 + 12, y, w2)
    y -= 40
    label(c, 'Optional permissions and attachments', M, y)
    checkbox(c, 'photo_permission_yes', 'Client grants event photo / video portfolio permission subject to written limits', M, y - 18, font_size=7.1)
    checkbox(c, 'photo_permission_no', 'No portfolio permission', M, y - 40, font_size=7.1)
    checkbox(c, 'attachment_music_form', 'Event, Music & Service Request Form attached', M + 300, y - 18, font_size=7.1)
    checkbox(c, 'attachment_addendum', 'Additional terms / venue rider attached', M + 300, y - 40, font_size=7.1)
    y -= 66
    labeled_field(c, 'Other attachments or special terms incorporated into the final agreement', 'agreement_attachments', M, y, CONTENT_W, 32, multiline=True)
    y -= 53
    y = callout(c, y, 'Acceptance',
        'A typed name placed in an unshared draft is not intended as acceptance. Use a final signing process that identifies the exact version, records each party intent to sign, and preserves the completed document.', 46)
    block_w = (CONTENT_W - 12) / 2
    signature_block(c, 'client_signature', 'CLIENT ACCEPTANCE', M, y, block_w)
    signature_block(c, 'provider_signature', 'DJ PHELIX ACCEPTANCE', M + block_w + 12, y, block_w)
    draw_footer(c, revision)
    c.save()


def create_request_form(path: Path) -> None:
    c = canvas.Canvas(str(path), pagesize=letter)
    c.setTitle('DJ Phelix Event Music and Service Request Form')
    c.setAuthor('DJ Phelix')
    c.setSubject('Fillable event planning, music request, service request, and venue logistics form')
    total = 5
    revision = 'Form revision 2026-12-16 | Planning worksheet - final services require written confirmation'

    # Page 1
    draw_header(c, 'EVENT, MUSIC & SERVICE REQUEST FORM', 'Client planning worksheet', 1, total, EMAILS['events'])
    y = PAGE_H - 96
    y = callout(c, y, 'How to use this form',
        'Save a copy, complete what you know, and return it before the planning deadline. This worksheet helps define expectations but does not add equipment, hours, staffing, or services to a signed agreement unless DJ Phelix confirms them in writing.', 58)
    y = section_bar(c, y, '01', 'Client and event profile')
    col = (CONTENT_W - 12) / 2
    labeled_field(c, 'Client / primary contact name', 'request_client_name', M, y, col, required=True)
    labeled_field(c, 'Organization / couple / host names', 'request_host_names', M + col + 12, y, col)
    y -= 37
    labeled_field(c, 'Email', 'request_email', M, y, col, required=True)
    labeled_field(c, 'Phone', 'request_phone', M + col + 12, y, col)
    y -= 43
    y = section_bar(c, y, '02', 'Event basics')
    w3 = (CONTENT_W - 20) / 3
    for i, (lbl, nm) in enumerate([
        ('Event type', 'request_event_type'), ('Event date', 'request_event_date'), ('Estimated guest count', 'request_guest_count')]):
        labeled_field(c, lbl, nm, M + i * (w3 + 10), y, w3, required=i < 2)
    y -= 37
    labeled_field(c, 'Venue name', 'request_venue_name', M, y, col, required=True)
    labeled_field(c, 'Venue address', 'request_venue_address', M + col + 12, y, col)
    y -= 37
    labeled_field(c, 'Venue coordinator / contact', 'request_venue_contact', M, y, col)
    labeled_field(c, 'Venue contact email / phone', 'request_venue_contact_details', M + col + 12, y, col)
    y -= 43
    y = section_bar(c, y, '03', 'Event goals and audience')
    labeled_field(c, 'Describe the overall atmosphere you want', 'request_atmosphere', M, y, CONTENT_W, 42, multiline=True)
    y -= 64
    labeled_field(c, 'Audience age range, cultural background, communities, or musical context', 'request_audience_context', M, y, CONTENT_W, 42, multiline=True)
    y -= 64
    label(c, 'Event priorities (select any)', M, y)
    priorities = [
        ('priority_dancing', 'Full dance floor'), ('priority_social', 'Conversation / social atmosphere'),
        ('priority_formalities', 'Smooth formalities'), ('priority_family', 'Family-friendly content'),
        ('priority_high_energy', 'High-energy club feel'), ('priority_background', 'Polished background music'),
    ]
    for i, (nm, txt) in enumerate(priorities):
        checkbox(c, nm, txt, M + (i % 3) * 175, y - 18 - (i // 3) * 22)
    draw_footer(c, revision)
    c.showPage()

    # Page 2
    draw_header(c, 'EVENT, MUSIC & SERVICE REQUEST FORM', 'Timeline, introductions, and formalities', 2, total, EMAILS['events'])
    y = PAGE_H - 96
    y = section_bar(c, y, '04', 'Event timeline')
    c.setFillColor(MUTED)
    c.setFont('Helvetica', 7.2)
    c.drawString(M, y, 'Enter the approximate time, location, responsible contact, and notes for each applicable moment.')
    y -= 15
    table_x = M
    widths = [114, 62, 88, CONTENT_W - 114 - 62 - 88]
    headers = ['Moment', 'Time', 'Location / zone', 'Notes, names, order, or cue']
    x = table_x
    c.setFillColor(DARK)
    c.rect(M, y - 18, CONTENT_W, 18, stroke=0, fill=1)
    for i, hd in enumerate(headers):
        c.setFillColor(WHITE)
        c.setFont('Helvetica-Bold', 6.8)
        c.drawString(x + 4, y - 12, hd)
        x += widths[i]
    y -= 22
    moments = [
        ('Guest arrival / doors', 'timeline_arrival'), ('Ceremony begins', 'timeline_ceremony'),
        ('Cocktail hour', 'timeline_cocktail'), ('Wedding party / host introductions', 'timeline_introductions'),
        ('Meal / dinner', 'timeline_dinner'), ('Toasts / speeches', 'timeline_toasts'),
        ('First dance / featured dance', 'timeline_first_dance'), ('Parent / family dances', 'timeline_parent_dances'),
        ('Open dancing', 'timeline_open_dancing'), ('Cake / dessert / special moment', 'timeline_cake'),
        ('Last call / closing announcements', 'timeline_last_call'), ('Final song / event end', 'timeline_final_song'),
    ]
    row_h = 31
    for idx, (moment, prefix) in enumerate(moments):
        c.setStrokeColor(LIGHT)
        c.setFillColor(PALE if idx % 2 == 0 else WHITE)
        c.rect(M, y - row_h + 3, CONTENT_W, row_h, stroke=1, fill=1)
        c.setFillColor(TEXT)
        c.setFont('Helvetica', 7.1)
        c.drawString(M + 4, y - 14, moment)
        text_field(c, f'{prefix}_time', M + widths[0] + 2, y - row_h + 7, widths[1] - 4, 20, moment + ' time', font_size=7.4)
        text_field(c, f'{prefix}_location', M + widths[0] + widths[1] + 2, y - row_h + 7, widths[2] - 4, 20, moment + ' location', font_size=7.0)
        text_field(c, f'{prefix}_notes', M + widths[0] + widths[1] + widths[2] + 2, y - row_h + 7, widths[3] - 4, 20, moment + ' notes', font_size=7.0)
        y -= row_h
    y -= 4
    labeled_field(c, 'Additional timeline, vendor, photographer, coordinator, or cue notes', 'timeline_additional_notes', M, y, CONTENT_W, 45, multiline=True)
    draw_footer(c, revision)
    c.showPage()

    # Page 3
    draw_header(c, 'EVENT, MUSIC & SERVICE REQUEST FORM', 'Music direction and key selections', 3, total, EMAILS['events'])
    y = PAGE_H - 96
    y = section_bar(c, y, '05', 'Music direction')
    col = (CONTENT_W - 12) / 2
    labeled_field(c, 'Favorite genres, artists, eras, or scenes', 'music_favorites', M, y, col, 44, multiline=True)
    labeled_field(c, 'Genres, artists, songs, or themes to avoid', 'music_avoid', M + col + 12, y, col, 44, multiline=True)
    y -= 66
    label(c, 'Content and request policy', M, y)
    checkbox(c, 'music_clean_only', 'Clean / radio edits only', M, y - 18)
    checkbox(c, 'music_explicit_ok', 'Explicit content may be used when appropriate', M + 155, y - 18)
    checkbox(c, 'music_guest_requests_yes', 'Guest requests encouraged', M, y - 40)
    checkbox(c, 'music_guest_requests_ask', 'Guest requests only after host approval', M + 155, y - 40)
    checkbox(c, 'music_line_dances_yes', 'Line dances welcome', M + 380, y - 18)
    checkbox(c, 'music_line_dances_no', 'Avoid line dances', M + 380, y - 40)
    y -= 67
    y = section_bar(c, y, '06', 'Key songs and cues')
    key_rows = [
        ('Ceremony prelude / seating', 'song_prelude'), ('Processional', 'song_processional'),
        ('Recessional', 'song_recessional'), ('Introductions / grand entrance', 'song_entrance'),
        ('First dance / featured dance', 'song_first_dance'), ('Parent / family dance 1', 'song_parent_1'),
        ('Parent / family dance 2', 'song_parent_2'), ('Cake / dessert / special moment', 'song_cake'),
        ('Private last dance / final dance', 'song_last_dance'), ('Final public song / exit', 'song_final'),
    ]
    widths = [150, CONTENT_W - 150]
    c.setFillColor(DARK)
    c.rect(M, y - 18, CONTENT_W, 18, stroke=0, fill=1)
    c.setFillColor(WHITE)
    c.setFont('Helvetica-Bold', 6.8)
    c.drawString(M + 4, y - 12, 'Moment')
    c.drawString(M + widths[0] + 4, y - 12, 'Song title, artist, version, start point, or cue notes')
    y -= 22
    row_h = 31
    for idx, (moment, nm) in enumerate(key_rows):
        c.setStrokeColor(LIGHT)
        c.setFillColor(PALE if idx % 2 == 0 else WHITE)
        c.rect(M, y - row_h + 3, CONTENT_W, row_h, stroke=1, fill=1)
        c.setFillColor(TEXT)
        c.setFont('Helvetica', 7)
        c.drawString(M + 4, y - 14, moment)
        text_field(c, nm, M + widths[0] + 2, y - row_h + 7, widths[1] - 4, 20, moment, font_size=7.2)
        y -= row_h
    draw_footer(c, revision)
    c.showPage()

    # Page 4
    draw_header(c, 'EVENT, MUSIC & SERVICE REQUEST FORM', 'Must-play, do-not-play, and MC details', 4, total, EMAILS['events'])
    y = PAGE_H - 96
    y = section_bar(c, y, '07', 'Priority music lists')
    col = (CONTENT_W - 12) / 2
    label(c, 'MUST-PLAY SONGS / ARTISTS', M, y)
    label(c, 'DO-NOT-PLAY SONGS / ARTISTS', M + col + 12, y)
    y -= 15
    row_h = 25
    for i in range(10):
        c.setFillColor(MUTED)
        c.setFont('Helvetica-Bold', 6.6)
        c.drawString(M, y - 14, f'{i+1}.')
        text_field(c, f'must_play_{i+1}', M + 17, y - row_h + 5, col - 17, 19, f'Must-play {i+1}', font_size=7.3)
        c.drawString(M + col + 12, y - 14, f'{i+1}.')
        text_field(c, f'do_not_play_{i+1}', M + col + 29, y - row_h + 5, col - 17, 19, f'Do-not-play {i+1}', font_size=7.3)
        y -= row_h
    y -= 9
    y = section_bar(c, y, '08', 'MC, announcements, and names')
    labeled_field(c, 'Names and phonetic pronunciations for introductions', 'mc_names_pronunciations', M, y, CONTENT_W, 55, multiline=True)
    y -= 77
    labeled_field(c, 'Formal announcements, dedications, surprises, restrictions, or people who may speak', 'mc_announcements', M, y, CONTENT_W, 55, multiline=True)
    y -= 77
    label(c, 'MC style preference', M, y)
    checkbox(c, 'mc_style_minimal', 'Minimal and concise', M, y - 18)
    checkbox(c, 'mc_style_warm', 'Warm and polished', M + 145, y - 18)
    checkbox(c, 'mc_style_high_energy', 'High energy', M + 290, y - 18)
    checkbox(c, 'mc_style_host_led', 'Follow host / coordinator cues', M + 410, y - 18)
    draw_footer(c, revision)
    c.showPage()

    # Page 5
    draw_header(c, 'EVENT, MUSIC & SERVICE REQUEST FORM', 'Services, venue logistics, and final notes', 5, total, EMAILS['events'])
    y = PAGE_H - 96
    y = section_bar(c, y, '09', 'Service and production requests - not automatically included')
    left = M
    right = M + CONTENT_W / 2
    req_left = [
        ('req_dj', 'DJ performance'), ('req_mc', 'MC / announcements'),
        ('req_ceremony_audio', 'Ceremony audio'), ('req_cocktail_audio', 'Cocktail-hour audio'),
        ('req_reception_sound', 'Reception sound'), ('req_wireless_mics', 'Wireless microphone(s)'),
    ]
    req_right = [
        ('req_dance_lighting', 'Dance-floor lighting'), ('req_uplighting', 'Uplighting inquiry'),
        ('req_extra_zone', 'Additional audio zone'), ('req_projector', 'Projector / screen inquiry'),
        ('req_outdoor', 'Outdoor setup'), ('req_other_service', 'Other service or equipment inquiry'),
    ]
    for idx, item in enumerate(req_left):
        checkbox(c, item[0], item[1], left, y - 18 - idx * 22)
    for idx, item in enumerate(req_right):
        checkbox(c, item[0], item[1], right, y - 18 - idx * 22)
    y -= 151
    labeled_field(c, 'Service quantities, locations, timing, or special equipment details', 'service_request_details', M, y, CONTENT_W, 42, multiline=True)
    y -= 64
    y = section_bar(c, y, '10', 'Venue logistics and operating conditions')
    w2 = (CONTENT_W - 12) / 2
    labeled_field(c, 'Load-in route, parking, stairs, elevator, security, or access window', 'venue_access_logistics', M, y, w2, 50, multiline=True)
    labeled_field(c, 'Power outlets, stage / booth location, dimensions, and sound limits', 'venue_power_space_limits', M + w2 + 12, y, w2, 50, multiline=True)
    y -= 72
    labeled_field(c, 'Outdoor weather plan, shelter, surface, and indoor backup', 'outdoor_weather_plan', M, y, w2, 48, multiline=True)
    labeled_field(c, 'Accessibility, sensory, language, cultural, or safety considerations', 'accessibility_special_considerations', M + w2 + 12, y, w2, 48, multiline=True)
    y -= 70
    y = section_bar(c, y, '11', 'Open questions and final confirmation')
    labeled_field(c, 'Questions, unresolved choices, or information DJ Phelix should confirm', 'open_questions', M, y, CONTENT_W, 52, multiline=True)
    y -= 74
    labeled_field(c, 'Client typed name', 'request_client_typed_name', M, y, w2, required=True)
    labeled_field(c, 'Date completed', 'request_completed_date', M + w2 + 12, y, w2)
    y -= 42
    y = callout(c, y, 'Before returning',
        'Review spelling, pronunciations, event times, song versions, venue rules, and the weather plan. Do not place Social Security numbers, EINs, banking details, passwords, or copies of identification in this form.', 51)
    draw_footer(c, revision)
    c.save()


if __name__ == '__main__':
    agreement_path = OUT_DIR / 'DJ_Phelix_Event_Service_Agreement_Template.pdf'
    request_path = OUT_DIR / 'DJ_Phelix_Event_Music_Service_Request_Form.pdf'
    create_agreement(agreement_path)
    create_request_form(request_path)
    print(agreement_path)
    print(request_path)
