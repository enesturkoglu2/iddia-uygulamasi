const VOWELS = 'aeıioöuü';
const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

export const lower = (s: string) => s.replace(/I/g, 'ı').replace(/İ/g, 'i').toLowerCase();

function ending(name: string) {
  const letters = lower(name.trim());
  const lastVowel = [...letters].reverse().find((c) => VOWELS.includes(c)) ?? 'e';
  return { lastVowel, endsWithVowel: VOWELS.includes(letters.slice(-1)) && letters.length > 0 };
}

/** Mert'e, Ayşe'ye, Kaan'a */
export function dative(name: string) {
  const { lastVowel, endsWithVowel } = ending(name);
  return `${name}'${endsWithVowel ? 'y' : ''}${'aıou'.includes(lastVowel) ? 'a' : 'e'}`;
}

/** Mert'in, Ayşe'nin, Umut'un */
export function genitive(name: string) {
  const { lastVowel, endsWithVowel } = ending(name);
  const vowel = 'aı'.includes(lastVowel) ? 'ı' : 'ou'.includes(lastVowel) ? 'u' : 'öü'.includes(lastVowel) ? 'ü' : 'i';
  return `${name}'${endsWithVowel ? 'n' : ''}${vowel}n`;
}

/** 2027-05-31 -> 31 Mayıs 2027 */
export function formatDate(iso: string) {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}
