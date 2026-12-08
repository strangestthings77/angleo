/**
 * Several words pasted at once on the admin student page: entries split by commas, semicolons
 * or new lines; inside an entry the English word comes first, then the Polish after " - ", "–",
 * "=", ":" or a tab ("deadline - termin; invoice = faktura; follow up"). A missing translation
 * stays empty — the form fills it from the dictionary for Nicole to check.
 */

export type PastedWord = { term: string; translation: string };

/** Most words one paste adds — the form takes the first ones and says how many it left out. */
export const MAX_PASTE = 500;

const ENTRY = /[,;\r\n]+/;
// A dash needs spaces around it — "follow-up" is one word.
const PAIR = /(?:^|\s+)[-–—]\s+|\s*[=:\t]\s*/;

export function parseWordList(text: string): PastedWord[] {
  const seen = new Set<string>();
  const words: PastedWord[] = [];
  for (const raw of text.split(ENTRY)) {
    const entry = raw.trim();
    if (!entry) continue;
    const pair = PAIR.exec(entry);
    const term = (pair ? entry.slice(0, pair.index) : entry).trim().slice(0, 120);
    const translation = pair
      ? entry
          .slice(pair.index + pair[0].length)
          .trim()
          .slice(0, 200)
      : '';
    const key = term.toLowerCase();
    if (!term || seen.has(key)) continue;
    seen.add(key);
    words.push({ term, translation });
  }
  return words;
}
