import { Language } from '@prisma/client';
import { renderEmail } from './mail-html';
import { replySubject } from './mail-text';

/** The words of the club's emails, in plain text, and of its support chat. */

const SUPPORT_RECEIVED: Record<Language, string> = {
  en: 'Thank you for contacting HCS support. We have received your message and will respond to you as soon as possible.',
  ar: 'شكرًا لتواصلك مع دعم HCS. لقد استلمنا رسالتك وسنرد عليك في أقرب وقت ممكن.',
  he: 'תודה שפנית לתמיכה של HCS. קיבלנו את הודעתך ונשיב לך בהקדם האפשרי.',
};

/**
 * "We got your message", posted in the member's support chat in their
 * language when they start a new conversation from the app.
 */
export function supportReceived(language: Language): string {
  return SUPPORT_RECEIVED[language];
}

const ACKNOWLEDGEMENTS: Record<Language, (name: string) => string> = {
  en: (name) =>
    `Hello ${name},\n\n` +
    'Thank you for contacting us. We have received your message and will reply to this email address as soon as we can.\n\n' +
    'You can reply to this email to add anything.',
  ar: (name) =>
    `مرحبًا ${name}،\n\n` +
    'شكرًا لتواصلك معنا. لقد استلمنا رسالتك وسنرد عليك على هذا البريد الإلكتروني في أقرب وقت ممكن.\n\n' +
    'يمكنك الرد على هذه الرسالة لإضافة أي تفاصيل.',
  he: (name) =>
    `שלום ${name},\n\n` +
    'תודה שפנית אלינו. קיבלנו את הודעתך ונשיב לכתובת דוא"ל זו בהקדם האפשרי.\n\n' +
    'אפשר להשיב להודעה זו כדי להוסיף פרטים.',
};

/** The heading and quote label of the acknowledgement's HTML. */
const ACKNOWLEDGEMENT_HTML: Record<Language, { heading: string; yourMessage: string }> = {
  en: { heading: 'We’ve received your message', yourMessage: 'Your message' },
  ar: { heading: 'لقد استلمنا رسالتك', yourMessage: 'رسالتك' },
  he: { heading: 'קיבלנו את הודעתך', yourMessage: 'ההודעה שלך' },
};

/** "We got your message", sent when the landing page's form is used. */
export function acknowledgement(
  language: Language,
  name: string,
  subject: string,
  message: string,
  signature: string,
): { subject: string; text: string; html: string } {
  const words = ACKNOWLEDGEMENTS[language](name);
  const paragraphs = words.split('\n\n');
  return {
    subject: replySubject(subject),
    text: `${words}\n\n— ${signature}\n\n${quote(message)}`,
    html: renderEmail({
      language,
      preheader: paragraphs[1] ?? paragraphs[0],
      heading: ACKNOWLEDGEMENT_HTML[language].heading,
      paragraphs,
      signature,
      quoted: { label: ACKNOWLEDGEMENT_HTML[language].yourMessage, title: subject, text: message },
    }),
  };
}

/**
 * An admin's reply as it is emailed: their words, the club's name, and the
 * message being answered quoted below, as mail apps do.
 */
export function replyEmail(
  reply: string,
  signature: string,
  answering: { name: string; at: Date; text: string } | null,
): { text: string; html: string } {
  const parts = [reply, `— ${signature}`];
  const wrote = answering && `On ${answering.at.toUTCString()}, ${answering.name} wrote:`;
  if (answering) parts.push(`${wrote}\n${quote(answering.text)}`);
  return {
    text: parts.join('\n\n'),
    html: renderEmail({
      preheader: reply.slice(0, 140),
      paragraphs: reply.trim().split(/\r?\n\s*\r?\n/),
      signature,
      quoted: answering ? { label: wrote!, text: answering.text } : undefined,
    }),
  };
}

function quote(text: string): string {
  return text
    .split(/\r?\n/)
    .map((line) => `> ${line}`)
    .join('\n');
}
