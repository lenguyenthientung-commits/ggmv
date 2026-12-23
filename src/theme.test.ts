import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { THEMES } from './theme';

const css = readFileSync(new URL('./index.css', import.meta.url), 'utf8');

const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
const token = (block: string, name: string) => block.match(new RegExp(`--${name}: (#[0-9a-f]{6})`))![1];

test('every theme has a CSS rule', () => {
  for (const { id } of THEMES.filter((t) => t.id !== 'auto')) {
    assert.ok(css.includes(`\nhtml[data-theme="${id}"] {`), id);
  }
});

test('Color of the Year accents are readable on light and dark surfaces', () => {
  for (const { id } of THEMES.filter((t) => / ’\d\d$/.test(t.name))) {
    const light = css.split(`\nhtml[data-theme="${id}"] {`)[1].split('}')[0];
    const dark = css.split(`\nhtml[data-mode="dark"][data-theme="${id}"]`)[1].split('}')[0];
    const pairs = [
      [token(light, 'color-accent'), '#f2eee6'],
      [token(light, 'color-accent'), token(light, 'color-on-accent')],
      [token(dark, 'color-accent'), token(light, 'theme-base')],
      [token(dark, 'color-accent'), token(dark, 'color-on-accent')],
    ];
    for (const [a, b] of pairs) assert.ok(contrast(a, b) >= 3, `${id}: ${a} on ${b} = ${contrast(a, b).toFixed(2)}`);
  }
});
