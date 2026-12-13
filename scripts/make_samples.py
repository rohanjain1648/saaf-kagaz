"""Makes the sample documents in public/samples. Every name and address is invented.

    pip install reportlab pymupdf opencv-python numpy
    python scripts/make_samples.py
"""
from pathlib import Path

import cv2
import numpy as np
import pymupdf
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table

OUT = Path(__file__).resolve().parent.parent / "public" / "samples"

BODY = ParagraphStyle("body", fontName="Times-Roman", fontSize=11.5, leading=17, alignment=TA_JUSTIFY, spaceAfter=8)
HEAD = ParagraphStyle("head", parent=BODY, fontName="Times-Bold", fontSize=15, alignment=TA_CENTER, spaceAfter=14)

# Terms that differ between the first draft and the one the landlord sends back.
FIRST = dict(rent="18,500", rent_words="Eighteen Thousand Five Hundred", upkeep="2,500", late="500", lock="six (6)",
             entry="at any time, with or without prior notice to the LESSEE,", refund="sixty (60)")
SECOND = dict(rent="19,500", rent_words="Nineteen Thousand Five Hundred", upkeep="3,000", late="200", lock="three (3)",
              entry="after giving the LESSEE twenty-four (24) hours prior notice in writing", refund="ninety (90)")


def paragraphs(t: dict) -> list[str]:
    return [
        "This Rental Agreement is made and executed at Bengaluru on this 14th day of December 2026, BETWEEN "
        "Mr. Suresh Gowda, residing at No. 14, 3rd Cross, Lakeview Layout, Bengaluru, hereinafter referred to as the "
        "LESSOR, of the ONE PART, AND Ms. Anjali Behera, daughter of Mr. Prakash Behera, permanently residing at "
        "Cuttack, Odisha, hereinafter referred to as the LESSEE, of the OTHER PART.",
        "WHEREAS the LESSOR is the absolute owner of the residential premises bearing Flat No. 302, Sample Residency, "
        "8th Main, Bengaluru, consisting of one bedroom, hall and kitchen (hereinafter the \"Schedule Premises\"), and "
        "has agreed to let out the same to the LESSEE on the following terms and conditions:",
        "<b>1. Term.</b> The tenancy shall be for a period of eleven (11) months commencing from 1st January 2027, "
        "and may be renewed by mutual consent with an enhancement of ten per cent (10%) in the monthly rent.",
        f"<b>2. Rent.</b> The LESSEE shall pay a monthly rent of Rs. {t['rent']}/- (Rupees {t['rent_words']} only) in "
        "advance on or before the 5th day of every English calendar month by bank transfer to the LESSOR.",
        f"<b>3. Late payment.</b> In the event of default in payment of rent by the due date, the LESSEE shall be liable "
        f"to pay a sum of Rs. {t['late']}/- for each day of delay until the rent is paid in full.",
        f"<b>4. Maintenance.</b> The LESSEE shall pay Rs. {t['upkeep']}/- per month towards maintenance of the common areas, "
        "in addition to the rent, and shall pay the electricity and water charges as per actual meter readings.",
        "<b>5. Security deposit.</b> The LESSEE shall pay an interest-free refundable security deposit of "
        "Rs. 1,85,000/- (Rupees One Lakh Eighty Five Thousand only), out of which Rs. 50,000/- has been paid as token "
        "advance and the balance of Rs. 1,35,000/- shall be paid on or before 28th December 2026, failing which this "
        "Agreement shall stand cancelled and the token advance shall stand forfeited.",
        f"<b>6. Refund of deposit.</b> The security deposit shall be refunded within {t['refund']} days from the date on "
        "which the LESSEE hands over vacant possession, after deducting one month's rent towards painting and cleaning "
        "irrespective of the condition of the Schedule Premises, and any arrears or damages as assessed by the LESSOR.",
        f"<b>7. Lock-in period.</b> Neither vacating nor termination by the LESSEE shall be permitted during the first "
        f"{t['lock']} months. If the LESSEE vacates during the lock-in period for any reason whatsoever, the entire "
        "security deposit shall stand forfeited to the LESSOR.",
        "<b>8. Termination.</b> After the lock-in period, the LESSEE may terminate this Agreement by giving two (2) "
        "months prior notice in writing. The LESSOR may terminate this Agreement at any time by giving fifteen (15) "
        "days notice without assigning any reason.",
        "<b>9. Revision of rent.</b> The LESSOR reserves the right to revise the monthly rent at any time during the "
        "tenancy at his sole discretion, and the LESSEE shall be bound to pay the revised rent from the following month.",
        "<b>10. Repairs.</b> All repairs to the Schedule Premises, including structural repairs, plumbing, seepage and "
        "electrical wiring, shall be carried out by the LESSEE at the LESSEE's own cost.",
        f"<b>11. Inspection.</b> The LESSOR or his agent may enter the Schedule Premises {t['entry']} for inspection or to "
        "show the Schedule Premises to prospective tenants or purchasers.",
        "<b>12. Essential services.</b> If the rent remains unpaid for more than seven (7) days, the LESSOR shall be "
        "entitled to disconnect the water and electricity supply to the Schedule Premises without further notice.",
        "<b>13. Use.</b> The LESSEE shall use the Schedule Premises for residential purposes only, shall not sublet or "
        "part with possession of any portion thereof, and shall not permit any guest to stay for more than three (3) "
        "consecutive nights without the written permission of the LESSOR.",
        "<b>14. Police verification.</b> The LESSEE shall furnish a copy of photo identity proof and two passport size "
        "photographs for police verification within seven (7) days from the commencement of the tenancy.",
        "<b>15. Overstay.</b> If the LESSEE fails to vacate on expiry or termination, the LESSEE shall be liable to pay "
        "damages of Rs. 2,000/- per day until vacant possession is delivered.",
        "<b>16. Disputes.</b> In the event of any dispute arising out of this Agreement, the decision of the LESSOR shall "
        "be final and binding on the LESSEE.",
        "IN WITNESS WHEREOF the parties have set their hands to this Agreement on the day, month and year first above written.",
    ]


def make_pdf(name: str, terms: dict) -> Path:
    path = OUT / name

    def frame(canvas, doc):
        canvas.setFont("Times-Italic", 9)
        canvas.drawCentredString(A4[0] / 2, 287 * mm, "SAMPLE FOR DEMONSTRATION. All names, places and terms are invented.")
        canvas.drawCentredString(A4[0] / 2, 10 * mm, f"Page {doc.page}")

    doc = SimpleDocTemplate(str(path), pagesize=A4, leftMargin=25 * mm, rightMargin=25 * mm, topMargin=20 * mm,
                            bottomMargin=20 * mm, title="Sample rental agreement", author="Saaf Kagaz", invariant=1)
    story = [Paragraph("RENTAL AGREEMENT", HEAD)]
    story += [Paragraph(text, BODY) for text in paragraphs(terms)]
    story += [Spacer(1, 14 * mm), Table([["LESSOR", "LESSEE"], ["", ""], ["Witness 1", "Witness 2"]],
                                         colWidths=[80 * mm, 80 * mm], rowHeights=[8 * mm, 14 * mm, 8 * mm])]
    doc.build(story, onFirstPage=frame, onLaterPages=frame)
    return path


def make_photo(pdf: Path, page: int, name: str) -> None:
    """Bends a page into something like a phone photo: tilted, shaded, grainy, soft."""
    rng = np.random.default_rng(7 + page)
    pix = pymupdf.open(pdf)[page].get_pixmap(dpi=170)
    paper = np.frombuffer(pix.samples, np.uint8).reshape(pix.height, pix.width, pix.n)[:, :, 2::-1].copy()
    h, w = paper.shape[:2]
    paper = (paper * np.array([0.90, 0.955, 0.965])).astype(np.uint8)  # warm indoor light

    W, H = int(w * 1.16), int(h * 1.12)
    grain = cv2.GaussianBlur(rng.normal(0, 1, (H, W)).astype(np.float32), (0, 0), sigmaX=60, sigmaY=1.2)
    desk = np.clip(np.array([52, 78, 112]) + grain[..., None] * 260, 0, 255).astype(np.uint8)
    corners = np.float32([[0, 0], [w, 0], [w, h], [0, h]])
    target = np.float32([[W * .085, H * .045], [W * .925, H * .07], [W * .965, H * .955], [W * .035, H * .925]])
    M = cv2.getPerspectiveTransform(corners, target)
    warped = cv2.warpPerspective(paper, M, (W, H), flags=cv2.INTER_AREA)
    mask = cv2.warpPerspective(np.full((h, w), 255, np.uint8), M, (W, H))
    soft = cv2.GaussianBlur(mask, (0, 0), 14).astype(np.float32)[..., None] / 255
    scene = desk * (1 - 0.45 * np.roll(soft, 10, axis=0))
    alpha = cv2.GaussianBlur(mask, (3, 3), 0).astype(np.float32)[..., None] / 255
    scene = scene * (1 - alpha) + warped * alpha

    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    light = 1.06 - 0.36 * np.clip((xx / W * 0.75 + yy / H * 0.6) - 0.35, 0, 1)
    fold = 1 - 0.10 * np.exp(-((yy - H * .52 - xx * .012) / 7) ** 2)
    scene = cv2.GaussianBlur((scene * (light * fold)[..., None]).astype(np.float32), (0, 0), 0.75)
    scene += rng.normal(0, 4.5, scene.shape)
    cv2.imwrite(str(OUT / name), np.clip(scene, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 80])


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    first = make_pdf("rent-agreement.pdf", FIRST)
    make_pdf("rent-agreement-second-draft.pdf", SECOND)
    for number in range(2):
        make_photo(first, number, f"rent-agreement-photo-{number + 1}.jpg")
