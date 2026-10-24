import { Language } from '@prisma/client';

const SUBJECT: Record<Language, string> = {
  en: 'Your HCS password reset code',
  ar: 'رمز إعادة تعيين كلمة المرور في HCS',
  he: 'קוד איפוס הסיסמה שלך ב-HCS',
};

const BODY: Record<Language, (name: string, code: string, minutes: number) => string> = {
  en: (name, code, minutes) =>
    `Hello ${name},\n\n` +
    'Use this code in the HCS app to choose a new password:\n\n' +
    `${code}\n\n` +
    `It works for ${minutes} minutes. If you did not ask to reset your password, ignore this email: your password has not changed.`,
  ar: (name, code, minutes) =>
    `مرحبًا ${name}،\n\n` +
    'استخدم هذا الرمز في تطبيق HCS لاختيار كلمة مرور جديدة:\n\n' +
    `${code}\n\n` +
    `الرمز صالح لمدة ${minutes} دقائق. إذا لم تطلب إعادة تعيين كلمة المرور، تجاهل هذه الرسالة: لم تتغير كلمة مرورك.`,
  he: (name, code, minutes) =>
    `שלום ${name},\n\n` +
    'השתמש בקוד הזה באפליקציית HCS כדי לבחור סיסמה חדשה:\n\n' +
    `${code}\n\n` +
    `הקוד תקף למשך ${minutes} דקות. אם לא ביקשת לאפס את הסיסמה, התעלם מהודעה זו: הסיסמה שלך לא השתנתה.`,
};

/** The email carrying a member's password reset [code], in their language. */
export function passwordResetEmail(
  language: Language,
  name: string,
  code: string,
  minutes: number,
): { subject: string; text: string } {
  return {
    subject: SUBJECT[language],
    text: BODY[language](name, code, minutes),
  };
}
