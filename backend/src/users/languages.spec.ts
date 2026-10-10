import { Language } from '@prisma/client';
import { defaultLanguage, normaliseLanguages, sameLanguages } from './languages';

describe('languages', () => {
  it('lists allowed languages once each, in the enum order', () => {
    expect(normaliseLanguages([Language.he, Language.en, Language.he])).toEqual([
      Language.en,
      Language.he,
    ]);
  });

  it('starts a member in English when allowed, else the first allowed', () => {
    expect(defaultLanguage([Language.ar, Language.en])).toBe(Language.en);
    expect(defaultLanguage([Language.ar, Language.he])).toBe(Language.ar);
  });

  it('compares allowed languages regardless of order', () => {
    expect(sameLanguages([Language.en, Language.ar], [Language.ar, Language.en])).toBe(true);
    expect(sameLanguages([Language.en], [Language.en, Language.ar])).toBe(false);
  });
});
