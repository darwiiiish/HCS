import { Language } from '@prisma/client';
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

/** "We got your message", sent when the landing page's form is used. */
export function acknowledgement(
  language: Language,
  name: string,
  subject: string,
  message: string,
  signature: string,
): { subject: string; text: string } {
  return {
    subject: replySubject(subject),
    text: `${ACKNOWLEDGEMENTS[language](name)}\n\n— ${signature}\n\n${quote(message)}`,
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
): string {
  const parts = [reply, `— ${signature}`];
  if (answering) {
    parts.push(`On ${answering.at.toUTCString()}, ${answering.name} wrote:\n${quote(answering.text)}`);
  }
  return parts.join('\n\n');
}

function quote(text: string): string {
  return text
    .split(/\r?\n/)
    .map((line) => `> ${line}`)
    .join('\n');
}
