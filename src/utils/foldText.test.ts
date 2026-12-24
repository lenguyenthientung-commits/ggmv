// Run with: npx tsx --test src/utils/foldText.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { foldText } from './foldText';

test('accents and đ do not matter', () => {
  assert.equal(foldText('Mặt Sẹo'), 'mat seo');
  assert.equal(foldText('Kẻ ĐÂM lén'), foldText('ke dam len'));
  assert.equal(foldText('Amélie 2001'), 'amelie 2001');
});
