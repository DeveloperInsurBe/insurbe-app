import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";

import type { DakApplicant } from "./cases";
import { INSURBE_LOGO_PNG_BASE64 } from "./certificateLogo";

/**
 * InsurBe's English "Preliminary Membership Confirmation" for a DAK customer.
 * Made when the reviewer confirms the allocation (case becomes Active), next to
 * DAK's own German letter. It carries InsurBe's name and details only: the
 * binding document stays DAK's letter, so the title is a confirmation, not the
 * certificate under Section 175 SGB V that only DAK can issue.
 */

export const dakEnglishCertificateEnabled = () => process.env.DAK_ENGLISH_CERTIFICATE === "true";

export const INSURBE_COMPANY = {
  name: "InsurBe GmbH",
  street: "Großgörschener Straße 15",
  city: "06686 Lützen",
  country: "Germany",
  phone: "+49 (0)1802 22 44 24",
  email: "enquiries@insurbe.com",
  website: "www.insurbe.com",
  register: "Insurance intermediary under § 34d GewO, register no. D-IOJC-EBSW8-35",
} as const;

export type DakCertificateData = {
  firstName: string;
  lastName: string;
  /** As stored on the application: YYYY-MM-DD or DD.MM.YYYY. */
  birthDate: string | null;
  street: string;
  postalCode: string;
  city: string;
  country: string;
  membershipNumber: string;
  caseNumber: string;
  /** Confirmed start date, YYYY-MM-DD. */
  startDate: string;
  /** Student wording (cover starts at enrolment) only for students. */
  student: boolean;
  issuedAt: Date;
};

export function dakCertificateData(input: {
  applicant: DakApplicant;
  caseNumber: string;
  membershipNumber: string;
  startDate: string;
  contributionCategory?: string | null;
  issuedAt?: Date;
}): DakCertificateData {
  const { applicant } = input;
  return {
    firstName: applicant.firstName,
    lastName: applicant.lastName,
    birthDate: applicant.birthDate,
    street: applicant.street,
    postalCode: applicant.postalCode,
    city: applicant.city,
    country: applicant.country,
    membershipNumber: input.membershipNumber,
    caseNumber: input.caseNumber,
    startDate: input.startDate,
    student: (input.contributionCategory || applicant.category) === "Student",
    issuedAt: input.issuedAt ?? new Date(),
  };
}

/** Preliminary_Membership_Certificate_<Lastname>.pdf, safe for any file system. */
export function dakCertificateFileName(lastName: string) {
  const safe = lastName
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 60);
  return `Preliminary_Membership_Certificate${safe ? `_${safe}` : ""}.pdf`;
}

/** DD.MM.YYYY from YYYY-MM-DD or DD.MM.YYYY; anything else is shown as given. */
export function formatCertificateDate(value: string | Date | null | undefined) {
  if (!value) return "";
  if (value instanceof Date) {
    return new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Berlin" }).format(value);
  }
  const iso = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[3]}.${iso[2]}.${iso[1]}`;
  const german = value.trim().match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (german) return `${german[1].padStart(2, "0")}.${german[2].padStart(2, "0")}.${german[3]}`;
  return value.trim();
}

/** Address lines without repeats or empty parts; the country is always on its own line. */
export function certificateAddressLines(data: Pick<DakCertificateData, "street" | "postalCode" | "city" | "country">) {
  const clean = (value: string) => value.replace(/\s+/g, " ").replace(/\s*,\s*/g, ", ").replace(/^,\s*|,\s*$/g, "").trim();
  const street = clean(data.street);
  const place = clean([data.postalCode, data.city].map((part) => part.trim()).filter(Boolean).join(" "));
  const country = clean(data.country);
  return [street, place, country].filter(Boolean);
}

/* -------------------------------------------------------------------------- */
/*                                    PDF                                     */
/* -------------------------------------------------------------------------- */

const PAGE = { width: 595.28, height: 841.89 }; // A4
const MARGIN = 62;
const BRAND = rgb(0x82 / 255, 0x0a / 255, 0xd1 / 255);
const TEXT = rgb(0.12, 0.12, 0.14);
const MUTED = rgb(0.42, 0.45, 0.5);
const LINE = rgb(0.86, 0.87, 0.9);

/** Standard PDF fonts only know Latin-1 (WinAnsi); replace what they cannot draw. */
function printable(font: PDFFont, value: string) {
  let out = "";
  for (const char of value) {
    try {
      font.encodeText(char);
      out += char;
    } catch {
      const plain = char.normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
      try {
        font.encodeText(plain);
        out += plain;
      } catch {
        out += "?";
      }
    }
  }
  return out;
}

/** Splits text into lines that fit the width. */
function wrap(font: PDFFont, size: number, value: string, width: number) {
  const lines: string[] = [];
  for (const paragraph of value.split("\n")) {
    let line = "";
    for (const word of paragraph.split(" ")) {
      const next = line ? `${line} ${word}` : word;
      if (line && font.widthOfTextAtSize(next, size) > width) {
        lines.push(line);
        line = word;
      } else {
        line = next;
      }
    }
    lines.push(line);
  }
  return lines;
}

export async function buildDakCertificatePdf(data: DakCertificateData): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const name = [data.firstName, data.lastName].filter(Boolean).join(" ");
  pdf.setTitle("Preliminary Membership Confirmation");
  pdf.setSubject(`DAK-Gesundheit membership of ${name}`);
  pdf.setAuthor(INSURBE_COMPANY.name);
  pdf.setCreator(INSURBE_COMPANY.name);
  pdf.setProducer(INSURBE_COMPANY.name);
  pdf.setCreationDate(data.issuedAt);

  const page = pdf.addPage([PAGE.width, PAGE.height]);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const logo = await pdf.embedPng(Buffer.from(INSURBE_LOGO_PNG_BASE64, "base64"));

  const text = (p: PDFPage, value: string, x: number, y: number, size: number, font = regular, color = TEXT) =>
    p.drawText(printable(font, value), { x, y, size, font, color });
  const right = PAGE.width - MARGIN;
  const textRight = (value: string, y: number, size: number, font = regular, color = TEXT) => {
    const safe = printable(font, value);
    page.drawText(safe, { x: right - font.widthOfTextAtSize(safe, size), y, size, font, color });
  };

  // Logo, top right.
  const logoWidth = 118;
  const logoHeight = (logo.height / logo.width) * logoWidth;
  page.drawImage(logo, { x: right - logoWidth, y: PAGE.height - 50 - logoHeight, width: logoWidth, height: logoHeight });

  // Sender details under the logo, right aligned.
  let y = PAGE.height - 50 - logoHeight - 26;
  for (const [value, font, color] of [
    [INSURBE_COMPANY.name, bold, TEXT],
    [INSURBE_COMPANY.street, regular, MUTED],
    [`${INSURBE_COMPANY.city}, ${INSURBE_COMPANY.country}`, regular, MUTED],
    [`Phone ${INSURBE_COMPANY.phone}`, regular, MUTED],
    [INSURBE_COMPANY.email, regular, MUTED],
    [INSURBE_COMPANY.website, regular, MUTED],
  ] as const) {
    textRight(value, y, 9, font, color);
    y -= 13;
  }

  // Return line and recipient, left.
  let left = PAGE.height - 160;
  text(page, `${INSURBE_COMPANY.name}, ${INSURBE_COMPANY.street}, ${INSURBE_COMPANY.city}`, MARGIN, left, 7.5, regular, MUTED);
  page.drawLine({ start: { x: MARGIN, y: left - 4 }, end: { x: MARGIN + 250, y: left - 4 }, thickness: 0.5, color: LINE });
  left -= 22;
  for (const line of [name, ...certificateAddressLines(data)]) {
    text(page, line, MARGIN, left, 11);
    left -= 15;
  }

  // Date and references, right.
  y -= 14;
  for (const [label, value] of [
    ["Date", formatCertificateDate(data.issuedAt)],
    ["Our reference", data.caseNumber],
  ]) {
    textRight(`${label}: ${value}`, y, 9.5);
    y -= 14;
  }

  // Title.
  y = Math.min(y, left) - 34;
  text(page, "Preliminary Membership Confirmation", MARGIN, y, 16, bold, BRAND);
  y -= 18;
  text(page, "Statutory health insurance with DAK-Gesundheit", MARGIN, y, 11, regular, MUTED);
  y -= 30;

  const body = (value: string, size = 10.5, font = regular, color = TEXT) => {
    for (const line of wrap(font, size, printable(font, value), right - MARGIN)) {
      text(page, line, MARGIN, y, size, font, color);
      y -= size + 5;
    }
  };

  body(`Dear ${name},`);
  y -= 6;
  body(
    "We are pleased to confirm that DAK-Gesundheit has accepted your application for membership in the German statutory health insurance. The details are:",
  );
  y -= 10;

  // Details table.
  const rows: [string, string][] = [
    ["First name", data.firstName],
    ["Last name", data.lastName],
    ["Date of birth", formatCertificateDate(data.birthDate)],
    ["Address", certificateAddressLines(data).join(", ")],
    ["Health insurance", "DAK-Gesundheit (statutory health insurance)"],
    ["DAK membership number", data.membershipNumber],
    ["Start of membership", formatCertificateDate(data.startDate)],
  ];
  const labelWidth = 150;
  page.drawLine({ start: { x: MARGIN, y: y + 12 }, end: { x: right, y: y + 12 }, thickness: 0.5, color: LINE });
  for (const [label, value] of rows) {
    const lines = wrap(regular, 10.5, printable(regular, value || "-"), right - MARGIN - labelWidth);
    text(page, label, MARGIN, y, 10.5, regular, MUTED);
    for (const [index, line] of lines.entries()) text(page, line, MARGIN + labelWidth, y - index * 15, 10.5, index ? regular : bold);
    y -= lines.length * 15 + 7;
    page.drawLine({ start: { x: MARGIN, y: y + 12 }, end: { x: right, y: y + 12 }, thickness: 0.5, color: LINE });
  }
  y -= 12;

  if (data.student) {
    body("Student health insurance begins on the date of enrolment (matriculation) at the university.");
    y -= 4;
  }
  body(
    "This confirmation is issued by InsurBe GmbH based on the membership confirmation from DAK-Gesundheit. The binding document is the letter issued by DAK-Gesundheit.",
  );
  y -= 4;
  body("If you have any questions, please contact us at enquiries@insurbe.com.");
  y -= 18;
  body("Kind regards");
  y -= 2;
  body("Your InsurBe team", 10.5, bold);

  // Footer.
  const footer = [
    `${INSURBE_COMPANY.name} · ${INSURBE_COMPANY.street} · ${INSURBE_COMPANY.city} · ${INSURBE_COMPANY.country}`,
    `${INSURBE_COMPANY.phone} · ${INSURBE_COMPANY.email} · ${INSURBE_COMPANY.website}`,
    INSURBE_COMPANY.register,
  ];
  page.drawLine({ start: { x: MARGIN, y: 66 }, end: { x: right, y: 66 }, thickness: 0.5, color: LINE });
  footer.forEach((line, index) => {
    const safe = printable(regular, line);
    page.drawText(safe, { x: (PAGE.width - regular.widthOfTextAtSize(safe, 7.5)) / 2, y: 52 - index * 11, size: 7.5, font: regular, color: MUTED });
  });

  // Plain drawn text, no form fields: nothing on the page can be edited in a PDF reader.
  return pdf.save();
}
