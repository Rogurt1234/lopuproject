import { it, expect } from 'vitest';
import { muteSuggestions } from '../src/lib/mute-suggestions.js';
it('excludes recurring ET/EN/RU stopwords while retaining recurrent named entities', () => {
  const rows = [
    'First Donald Trump speaks today',
    'First Donald Trump meets officials',
    'First Donald Trump gives interview',
    'Esimene Peeter Kaldre meenutus',
    'Esimene Peeter Kaldre intervjuu',
    'Esimene Peeter Kaldre saade',
    'Первый Илон Маск дал интервью',
    'Первый Илон Маск рассказал новости',
    'Первый Илон Маск прибыл сегодня',
  ];
  const suggestions = muteSuggestions(rows),
    words = suggestions.map((s) => s.keyword);
  expect(words).toEqual(expect.arrayContaining(['donald trump', 'peeter kaldre', 'илон маск']));
  expect(words.some((w) => /first|esimene|первый|today|interview/.test(w))).toBe(false);
  expect(suggestions.every((s) => s.count === 3)).toBe(true);
});
it('requires three supporting articles, counts repeated mentions once and rejects ordinary initial capitals', () => {
  expect(muteSuggestions(['NATO NATO NATO NATO meets'])).toEqual([]);
  expect(
    muteSuggestions(['Markets rise today', 'Markets fall again', 'Markets move slowly']),
  ).toEqual([]);
  expect(muteSuggestions(['NATO meets today', 'NATO holds talks', 'NATO updates plan'])).toEqual([
    { keyword: 'nato', count: 3 },
  ]);
});
it('accepts known lower-case places and topics with Unicode word boundaries', () => {
  const rows = [
    'eesti teadus areneb',
    'eesti teadus toetab kasvu',
    'eesti teadus saab toetust',
    'eestikeelne teaduslugu',
  ];
  expect(muteSuggestions(rows, ['Eesti', 'Teadus'])).toEqual([
    { keyword: 'eesti', count: 3 },
    { keyword: 'teadus', count: 3 },
  ]);
});
