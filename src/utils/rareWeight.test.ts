// Run with: npx tsx --test src/utils/rareWeight.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Movie } from '../types/cinema';
import { rareWeights } from './rareWeight';

const film = (suggestedBy: string, genres: string[], watched = false) => ({ suggestedBy, genres, watched }) as Movie;
const weigh = rareWeights([film('Lộc', ['Drama'], true), film('Lộc ', ['Drama', 'Bí ẩn'], true)]);

test('fewer watched films by the proposer weighs more', () => {
  assert.equal(weigh(film('Nem', ['Hài'])), 1);
  assert.equal(weigh(film('Lộc', ['Hài'])), 1 / 3);
});

test('rarely watched genres weigh more, averaged over tags', () => {
  assert.equal(weigh(film('Nem', ['Drama'])), 1 / 3);
  assert.equal(weigh(film('Nem', ['Drama', 'Hài'])), 1 / 2);
});

test('a film already watched weighs half; no genres or history still gets a slice', () => {
  assert.equal(weigh(film('Nem', ['Hài'], true)), 1 / 2);
  assert.equal(rareWeights([])(film('Nem', [])), 1);
});
