import { describe, expect, it } from 'vitest';
import { MAX_PASTE, parseWordList } from './word-paste';

describe('parseWordList', () => {
  it('splits entries on commas, semicolons and new lines', () => {
    expect(
      parseWordList('deadline, invoice;meeting\nbudget\r\n\r\nagenda').map((w) => w.term),
    ).toEqual(['deadline', 'invoice', 'meeting', 'budget', 'agenda']);
  });

  it('reads the translation after a spaced dash, =, : or a tab', () => {
    expect(
      parseWordList(
        'deadline - termin; invoice – faktura; budget=budżet; fee: opłata; agenda\tporządek',
      ),
    ).toEqual([
      { term: 'deadline', translation: 'termin' },
      { term: 'invoice', translation: 'faktura' },
      { term: 'budget', translation: 'budżet' },
      { term: 'fee', translation: 'opłata' },
      { term: 'agenda', translation: 'porządek' },
    ]);
  });

  it('keeps hyphenated words and slash alternatives whole', () => {
    expect(parseWordList('follow-up - kontynuacja / dalszy ciąg')).toEqual([
      { term: 'follow-up', translation: 'kontynuacja / dalszy ciąg' },
    ]);
  });

  it('leaves the translation empty when there is none', () => {
    expect(parseWordList('to loop someone in')).toEqual([
      { term: 'to loop someone in', translation: '' },
    ]);
  });

  it('drops empty entries and repeats (case-insensitive)', () => {
    expect(parseWordList(' , ; Deadline ; deadline - termin ; - nic').map((w) => w.term)).toEqual([
      'Deadline',
    ]);
  });

  it(`returns every word, even past ${MAX_PASTE} (the form caps and says so)`, () => {
    const text = Array.from({ length: MAX_PASTE + 20 }, (_, i) => `word${i}`).join(', ');
    expect(parseWordList(text)).toHaveLength(MAX_PASTE + 20);
  });
});
