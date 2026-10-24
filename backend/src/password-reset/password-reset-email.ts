import { Language } from '@prisma/client';
import { renderEmail } from '../messages/mail-html';

interface Words {
  subject: string;
  heading: string;
  greeting: (name: string) => string;
  intro: string;
  codeLabel: string;
  afterCode: (minutes: number) => string[];
}

const WORDS: Record<Language, Words> = {
  en: {
    subject: 'Your HCS password reset code',
    heading: 'Reset your password',
    greeting: (name) => `Hello ${name},`,
    intro: 'Use this code in the HCS app to choose a new password.',
    codeLabel: 'Your code',
    afterCode: (minutes) => [
      `It works for ${minutes} minutes.`,
      'If you did not ask to reset your password, ignore this email: your password has not changed.',
    ],
  },
  ar: {
    subject: 'رمز إعادة تعيين كلمة المرور في HCS',
    heading: 'إعادة تعيين كلمة المرور',
    greeting: (name) => `مرحبًا ${name}،`,
    intro: 'استخدم هذا الرمز في تطبيق HCS لاختيار كلمة مرور جديدة.',
    codeLabel: 'رمزك',
    afterCode: (minutes) => [
      `الرمز صالح لمدة ${minutes} دقائق.`,
      'إذا لم تطلب إعادة تعيين كلمة المرور، تجاهل هذه الرسالة: لم تتغير كلمة مرورك.',
    ],
  },
  he: {
    subject: 'קוד איפוס הסיסמה שלך ב-HCS',
    heading: 'איפוס הסיסמה',
    greeting: (name) => `שלום ${name},`,
    intro: 'השתמש בקוד הזה באפליקציית HCS כדי לבחור סיסמה חדשה.',
    codeLabel: 'הקוד שלך',
    afterCode: (minutes) => [
      `הקוד תקף למשך ${minutes} דקות.`,
      'אם לא ביקשת לאפס את הסיסמה, התעלם מהודעה זו: הסיסמה שלך לא השתנתה.',
    ],
  },
};

/**
 * The email carrying a member's password reset [code], in their language: as
 * HCS's HTML design, with the same words as plain text beside it.
 */
export function passwordResetEmail(
  language: Language,
  name: string,
  code: string,
  minutes: number,
): { subject: string; text: string; html: string } {
  const words = WORDS[language];
  const intro = [words.greeting(name), words.intro];
  const afterCode = words.afterCode(minutes);
  return {
    subject: words.subject,
    text: [...intro, code, ...afterCode, '— HCS'].join('\n\n'),
    html: renderEmail({
      language,
      preheader: words.intro,
      heading: words.heading,
      paragraphs: intro,
      code: { label: words.codeLabel, value: code },
      afterCode,
      signature: 'HCS',
    }),
  };
}
