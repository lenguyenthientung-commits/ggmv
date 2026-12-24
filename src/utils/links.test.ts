// Run with: npx tsx --test src/utils/links.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { webUrl, youtubeEmbed } from './links';

test('a pasted link always opens as a web address', () => {
  assert.equal(webUrl(' phimhay.vn/mat-seo '), 'https://phimhay.vn/mat-seo');
  assert.equal(webUrl('https://drive.google.com/x'), 'https://drive.google.com/x');
  assert.equal(webUrl('HTTP://a.vn'), 'HTTP://a.vn');
  for (const bad of ['', 'Netflix', 'xem ở nhà Lộc', 'javascript:alert(1)', 'data:text/html,x.y']) assert.equal(webUrl(bad), null);
});

test('only single YouTube videos are embedded', () => {
  const player = 'https://www.youtube.com/embed/dQw4w9WgXcQ?autoplay=1&rel=0';
  for (const link of [
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=5s',
    'https://m.youtube.com/watch?app=desktop&v=dQw4w9WgXcQ',
    'https://youtu.be/dQw4w9WgXcQ?si=abc',
    'https://www.youtube.com/shorts/dQw4w9WgXcQ',
    'https://www.youtube.com/embed/dQw4w9WgXcQ',
  ]) assert.equal(youtubeEmbed(link), player);
  assert.equal(youtubeEmbed('https://www.youtube.com/results?search_query=Scarface+trailer'), null);
  assert.equal(youtubeEmbed('https://www.imdb.com/video/vi123'), null);
});
