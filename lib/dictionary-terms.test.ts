import { describe, expect, it } from 'vitest';
import {
  foldPolish,
  mergeTranslations,
  normalisePolish,
  normaliseTerm,
  reverseMatches,
  senseOptions,
  splitGloss,
} from '@/lib/dictionary-terms';

describe('normaliseTerm', () => {
  it.each([
    ['To make out', 'make out'],
    ['to loop someone in', 'loop in'],
    ['Break sth down', 'break down'],
    ['deadline', 'deadline'],
  ])('%j → %j', (input, key) => expect(normaliseTerm(input)).toBe(key));
});

describe('splitGloss', () => {
  it('splits options and keeps parenthesised commas', () => {
    expect(splitGloss('pieścić się, całować, obejmować')).toEqual([
      'pieścić się',
      'całować',
      'obejmować',
    ]);
    expect(splitGloss('prąd (morski, rzeki, powietrza, itp.)')).toEqual([
      'prąd (morski, rzeki, powietrza, itp.)',
    ]);
  });

  it('drops qualifiers and "itp."', () => {
    expect(splitGloss('o wodzie: bieżąca')).toEqual(['bieżąca']);
    expect(splitGloss('wypisać, wystawić czek itp.')).toEqual(['wypisać', 'wystawić czek']);
  });
});

describe('normalisePolish', () => {
  it.each([
    ['  Zrobione! ', 'zrobione'],
    ['Spotkać  się', 'spotkać się'],
    ['„termin”', 'termin'],
  ])('%j → %j', (input, key) => expect(normalisePolish(input)).toBe(key));
});

describe('reverseMatches', () => {
  const senses = [
    { term: 'tin', gloss: 'cynowy; zrobiony z cyny' },
    { term: 'deadline', gloss: 'nieprzekraczalny termin' },
    { term: 'term', gloss: 'termin, okres' },
    { term: 'invoice', gloss: 'faktura, rachunek' },
    { term: 'castle', gloss: 'zrobić roszadę' },
  ];

  it('puts exact options first, two-word options after, and skips descriptions', () => {
    expect(reverseMatches('Termin', senses)).toEqual(['term', 'deadline']);
    expect(reverseMatches('zrobiony', senses)).toEqual([]);
    expect(reverseMatches('rachunek', senses)).toEqual(['invoice']);
    expect(reverseMatches('zrobić', senses)).toEqual([]);
  });
});

describe('mergeTranslations', () => {
  it('puts words both lists share first, then the rest, without repeats', () => {
    expect(
      mergeTranslations(
        ['ready', 'prepared', 'ready', 'to', 'TV dinner'],
        ['done', 'Ready', 'set'],
      ),
    ).toEqual(['ready', 'prepared', 'TV dinner', 'done', 'set']);
    expect(mergeTranslations(['term'], ['term', 'date', 'deadline'])).toEqual([
      'term',
      'date',
      'deadline',
    ]);
  });
});

describe('foldPolish', () => {
  it.each([
    ['Robić', 'robic'],
    ['robic', 'robic'],
    ['Źdźbło żółwia', 'zdzblo zolwia'],
    [' Spotkać  się ', 'spotkac sie'],
  ])('%j → %j', (input, key) => expect(foldPolish(input)).toBe(key));
});

describe('senseOptions', () => {
  it.each([
    ['to make (to cause the existence of)', ['make']],
    ['deal, agreement, arrangement', ['deal', 'agreement', 'arrangement']],
    ['to post, to mail', ['post', 'mail']],
    ['used as a generic verb, sometimes to replace another; to do', ['do']],
    ['ready, prepared (made earlier and ready to be used)', ['ready', 'prepared']],
    ['to make; to cause (to effect, or produce)', ['make', 'cause']],
    [
      'deadline, due date; time frame (specific date when something is to happen)',
      ['deadline', 'due date', 'time frame'],
    ],
  ])('%j', (input, options) => expect(senseOptions(input)).toEqual(options));
});
