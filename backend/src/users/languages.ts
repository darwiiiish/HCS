import { Language } from '@prisma/client';

/**
 * Which languages a member may use the app in, and which one they are in.
 * Pure rules, apart from the database, so UsersService only stores them.
 */

/**
 * [languages] without repeats, in the enum's order (English, Arabic,
 * Hebrew), so the app lists them the same way whatever order they were sent.
 */
export function normaliseLanguages(languages: Language[]): Language[] {
  const order = Object.values(Language);
  return order.filter((language) => languages.includes(language));
}

/** English when it is allowed, else the first allowed language. */
export function defaultLanguage(languages: Language[]): Language {
  return languages.includes(Language.en) ? Language.en : languages[0];
}

export function sameLanguages(a: Language[], b: Language[]): boolean {
  return a.length === b.length && a.every((language) => b.includes(language));
}
