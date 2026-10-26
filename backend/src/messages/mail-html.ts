import { Language } from '@prisma/client';

/**
 * The club's emails as HTML: the HCS logo on a dark band, the words on a
 * parchment card, the message being answered in a box below. Tables and
 * inline styles only, which is what Gmail, Outlook and Apple Mail all show
 * alike. The plain text is always sent beside it, for mail apps without HTML.
 */

const SITE_URL = 'https://horsecaresolutions.com';
/** PNG, not WebP or SVG: Outlook and older Gmail show neither. */
const LOGO_URL = `${SITE_URL}/assets/hcs-capital-horse-logo-v5.png`;

/** The landing page's colours. */
const MOSS = '#182818';
const PARCHMENT = '#f5efda';
const PARCHMENT_DEEP = '#e6dcc0';
const CARD = '#fffdf7';
const INK = '#1d1912';
const MUTED = '#6b5f4c';
const OXBLOOD = '#6b111b';
const SAND = '#c8a679';
const LIMESTONE = '#a37d53';

const SERIF = "Georgia, 'Times New Roman', Times, serif";
const SANS = "-apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

export interface EmailContent {
  /** Sets the reading direction; unknown (an admin's reply) lets each block decide. */
  language?: Language;
  /** The line mail apps show after the subject in the list of emails. */
  preheader: string;
  heading?: string;
  /** Plain text paragraphs; line breaks inside one are kept. */
  paragraphs: string[];
  /** A short code to type somewhere else, shown large in its own box. */
  code?: { label: string; value: string };
  /** Plain text paragraphs after [code]. */
  afterCode?: string[];
  signature: string;
  /** The message being answered. */
  quoted?: { label: string; title?: string; text: string };
}

export function renderEmail(content: EmailContent): string {
  const rtl = content.language === Language.ar || content.language === Language.he;
  const dir = content.language ? (rtl ? 'rtl' : 'ltr') : 'auto';
  const align = rtl ? 'right' : 'left';
  const lang = content.language ?? 'en';

  const heading = content.heading
    ? `<h1 dir="${dir}" style="margin:0 0 20px;font-family:${SERIF};font-size:26px;line-height:1.3;font-weight:normal;color:${OXBLOOD};text-align:${align};">${escape(content.heading)}</h1>`
    : '';

  const paragraph = (p: string) =>
    `<p dir="${dir}" style="margin:0 0 16px;font-family:${SANS};font-size:16px;line-height:1.6;color:${INK};text-align:${align};">${lines(p)}</p>`;
  const paragraphs =
    content.paragraphs.map(paragraph).join('') +
    (content.code ? codeBox(content.code, dir, align, rtl) : '') +
    (content.afterCode ?? []).map(paragraph).join('');

  const signature = `<p dir="${dir}" style="margin:24px 0 0;font-family:${SERIF};font-size:17px;font-style:italic;color:${OXBLOOD};text-align:${align};">— ${escape(content.signature)}</p>`;

  const quoted = content.quoted ? quoteBox(content.quoted, dir, align, rtl) : '';

  return `<!doctype html>
<html lang="${lang}" dir="${rtl ? 'rtl' : 'ltr'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light only">
<title>${escape(content.heading ?? content.signature)}</title>
</head>
<body style="margin:0;padding:0;background-color:${PARCHMENT_DEEP};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escape(content.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${PARCHMENT_DEEP}" style="background-color:${PARCHMENT_DEEP};">
<tr><td align="center" style="padding:32px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;">
<tr><td align="center" bgcolor="${MOSS}" style="background-color:${MOSS};padding:32px 24px 28px;border-radius:12px 12px 0 0;">
<a href="${SITE_URL}" style="text-decoration:none;"><img src="${LOGO_URL}" width="180" alt="HCS" style="display:block;width:180px;max-width:60%;height:auto;border:0;margin:0 auto;color:${PARCHMENT};font-family:${SERIF};font-size:32px;"></a>
</td></tr>
<tr><td height="4" bgcolor="${SAND}" style="background-color:${SAND};font-size:0;line-height:0;">&nbsp;</td></tr>
<tr><td bgcolor="${CARD}" style="background-color:${CARD};padding:36px 32px 32px;border-radius:0 0 12px 12px;">
${heading}${paragraphs}${signature}${quoted}
</td></tr>
<tr><td align="center" style="padding:24px 16px 0;font-family:${SANS};font-size:12px;line-height:1.6;color:${MUTED};">
Horse Care Solutions &middot; <a href="${SITE_URL}" style="color:${LIMESTONE};text-decoration:underline;">horsecaresolutions.com</a>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

/** The code, centred in a parchment box; digits always read left to right. */
function codeBox(
  code: NonNullable<EmailContent['code']>,
  dir: string,
  align: string,
  rtl: boolean,
): string {
  const label = rtl ? 'font-size:13px;' : 'font-size:11px;letter-spacing:1.5px;text-transform:uppercase;';
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 24px;">
<tr><td align="center" bgcolor="${PARCHMENT}" style="background-color:${PARCHMENT};border-top:3px solid ${LIMESTONE};padding:20px;border-radius:6px;">
<p dir="${dir}" style="margin:0 0 8px;font-family:${SANS};${label}color:${MUTED};text-align:center;">${escape(code.label)}</p>
<p dir="ltr" style="margin:0;font-family:${SANS};font-size:36px;line-height:1.2;font-weight:bold;letter-spacing:10px;color:${OXBLOOD};text-align:center;">${escape(code.value)}</p>
</td></tr>
</table>`;
}

function quoteBox(
  quoted: NonNullable<EmailContent['quoted']>,
  dir: string,
  align: string,
  rtl: boolean,
): string {
  const side = rtl ? 'right' : 'left';
  // Spaced capitals suit Latin letters; spacing breaks Arabic's joined ones.
  const label = rtl ? 'font-size:13px;' : 'font-size:11px;letter-spacing:1.5px;text-transform:uppercase;';
  const title = quoted.title
    ? `<p dir="${dir}" style="margin:0 0 8px;font-family:${SERIF};font-size:16px;font-weight:bold;color:${INK};text-align:${align};">${escape(quoted.title)}</p>`
    : '';
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:32px;">
<tr><td bgcolor="${PARCHMENT}" style="background-color:${PARCHMENT};border-${side}:3px solid ${LIMESTONE};padding:16px 20px;border-radius:6px;">
<p dir="${dir}" style="margin:0 0 8px;font-family:${SANS};${label}color:${MUTED};text-align:${align};">${escape(quoted.label)}</p>
${title}<p dir="${dir}" style="margin:0;font-family:${SANS};font-size:14px;line-height:1.6;color:${MUTED};text-align:${align};">${lines(quoted.text)}</p>
</td></tr>
</table>`;
}

function lines(text: string): string {
  return escape(text.trim()).replace(/\r?\n/g, '<br>');
}

function escape(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
