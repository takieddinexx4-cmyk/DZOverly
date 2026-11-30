import { ar } from './ar';
import { en } from './en';
import { fr } from './fr';
import { Language, Translations } from './types';

export type { Language, Translations };

export const translations: Record<Language, Translations> = {
  ar,
  en,
  fr,
};

export function getDirection(lang: Language): 'rtl' | 'ltr' {
  return lang === 'ar' ? 'rtl' : 'ltr';
}
