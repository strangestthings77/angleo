import { describe, expect, it } from 'vitest';
import { acceptedAnswers, checkAnswer, meansPrompt, normalise, stem } from '@/lib/answer-check';

describe('normalise', () => {
  it('ignores case, punctuation, spacing and Polish diacritics', () => {
    expect(normalise('  Całować  się! ')).toBe('calowac sie');
    expect(normalise('Łódź')).toBe('lodz');
  });
});

describe('acceptedAnswers', () => {
  it('splits alternatives and expands optional parts', () => {
    expect(acceptedAnswers('całować (się) / obściskiwać się').sort()).toEqual(
      ['calowac', 'calowac sie', 'obsciskiwac sie'].sort(),
    );
  });
});

describe('stem', () => {
  it('cuts Polish endings but keeps at least 3 letters', () => {
    expect(stem('nudny')).toBe('nud');
    expect(stem('nuda')).toBe('nud');
    expect(stem('kot')).toBe('kot');
    expect(stem('kota')).toBe('kot');
  });
});

describe('checkAnswer', () => {
  it.each([
    ['całować się', 'całować się', 'correct'],
    ['calowac sie', 'całować się', 'correct'],
    ['calowac si', 'całować się', 'almost'],
    ['całować', 'całować (się)', 'correct'],
    ['obściskiwać się', 'całować się / obściskiwać się', 'correct'],
    ['termin', 'termin (ostateczny)', 'correct'],
    ['termin ostateczny', 'termin (ostateczny)', 'correct'],
    ['włączyć kogoś', 'włączyć kogoś (do rozmowy, wątku)', 'correct'],
    ['zrobmy przewre', 'zróbmy przerwę', 'almost'],
    ['kod', 'kot', 'wrong'], // short words get no typo leeway
    ['nuda', 'nudny', 'form'],
    ['nudne', 'nudny', 'form'],
    ['zmęczenie', 'zmęczony', 'form'],
    ['elastyczność', 'elastyczny', 'form'],
    ['prowadzic firma', 'prowadzić firmę', 'form'],
    ['upewnić', 'upewnić się / dopilnować', 'form'],
    ['zestresowana', 'zestresowany', 'form'],
    ['konkurent', 'konkurencja', 'form'], // long stem, one letter off
    ['sprzedawać', 'sprzęt', 'wrong'], // short stem, one letter off — a different word
    ['tragedia', 'tragiczny', 'wrong'],
    ['prawda', 'prawo', 'wrong'],
    ['karta', 'kara', 'wrong'],
    ['firma', 'prowadzić firmę', 'wrong'], // every word must be there
    ['spotkanie', 'całować się', 'wrong'],
    ['', 'całować się', 'wrong'],
  ])('%j for %j → %s', (typed, translation, result) => {
    expect(checkAnswer(typed, translation).result).toBe(result);
  });
});

describe('checkAnswer with dictionary alternatives', () => {
  const makeOut = ['zrozumieć', 'zorientować się w czymś', 'pieścić się', 'całować', 'obejmować'];

  it('reports another real meaning as "other"', () => {
    const verdict = checkAnswer('zrozumiec', 'całować się', makeOut);
    expect(verdict.result).toBe('other');
    expect(verdict.result === 'other' && verdict.matched).toBe('zrozumieć');
  });

  it('prefers the lesson meaning over alternatives', () => {
    expect(checkAnswer('całować się', 'całować się', makeOut).result).toBe('correct');
  });

  it('still rejects unrelated answers', () => {
    expect(checkAnswer('spotkanie', 'całować się', makeOut).result).toBe('wrong');
  });
});

describe('checkAnswer in English (Sprawdzian PL → EN)', () => {
  const en = (typed: string, term: string, others: string[] = []) =>
    checkAnswer(typed, term, [], { lang: 'en', others }).result;

  it.each([
    ['employ', 'employ', 'correct'],
    ['to employ', 'employ', 'correct'],
    ['employ', 'to employ', 'correct'],
    ['a discount', 'discount', 'correct'],
    ['factories', 'factory / factories', 'correct'],
    ['speak with', 'speak to / speak with someone', 'correct'],
    ['talk about', 'talk about something', 'correct'],
    ['speak with someone', 'speak to / speak with someone', 'correct'],
    ['PPE', 'PPE (personal protective equipment)', 'correct'],
    ['understand clients needs', 'understand clients’ needs', 'correct'],
    ['warehose', 'warehouse', 'almost'],
    ['nudny', 'boring', 'wrong'],
  ])('%j for %j → %s', (typed, term, result) => {
    expect(en(typed, term)).toBe(result);
  });

  it("treats another of the student's words as wrong, not a typo", () => {
    expect(en('employer', 'employee')).toBe('almost');
    expect(en('employer', 'employee', ['employer', 'employ'])).toBe('wrong');
  });
});

describe('meansPrompt', () => {
  it('finds a dictionary sense of the typed word that matches the Polish prompt', () => {
    expect(meansPrompt('firma / działalność', ['firma', 'przedsiębiorstwo'])).toBe('firma');
    expect(meansPrompt('nudny', ['nuda'])).toBe('nuda'); // another form counts
    expect(meansPrompt('firma', ['jedzenie', 'posiłek'])).toBeNull();
  });
});
