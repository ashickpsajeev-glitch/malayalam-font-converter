'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { toFont, toUnicode, segments, review, normalize, LETTERS, FAMILIES } = require('../js/converter.js');

const V = '\u0D4D';
const fml = (text, more) => toFont(text, { family: 'fml', ...more });

test('everyday words', () => {
  const words = {
    'മലയാളം': 'aebmfw', 'കേരളം': 'tIcfw', 'എന്റെ': 'Fsâ', 'സ്ത്രീ': 'kv{Xo', 'പ്രേമം': 't{]aw',
    'ക്രിസ്മസ്': '{Inkvakv', 'ന്യൂസ്': '\\yqkv', 'ഓണം': 'HmWw', 'ഔഷധം': 'Huj[w', 'ഐശ്വര്യം': 'sFizcyw',
    'കാഴ്ച': 'ImgvN', 'രാഷ്ട്രം': 'cm{ãw', 'വന്നു': 'h¶p',
  };
  for (const [word, keys] of Object.entries(words)) assert.equal(fml(word), keys, word);
});

test('ണ്ട uses the key each family has for it', () => {
  const keys = { fml: 'I\u00EF', mltt: 'I\u00AD', mlkv: 'I@', scribe: 'I>', apple: 'I@' };
  for (const [family, expected] of Object.entries(keys)) {
    assert.equal(toFont('കണ്ട', { family }), expected, family);
    assert.equal(toUnicode(expected, { family }), 'കണ്ട', family);
  }
  assert.equal(toFont('കണ്ട', { family: 'mltt', splitNda: true }), 'IWvS');
});

test('English words are left alone and reported', () => {
  assert.equal(fml('YouTube-ൽ T-Shirt 5G'), 'YouTube\u00FE\u00C2 T-Shirt 5G');
  assert.deepEqual(review(segments('YouTube-ൽ T-Shirt 5G, YouTube!', {})).other, ['YouTube', 'T-Shirt', '5G']);
});

test('digits and punctuation', () => {
  assert.equal(fml('10-12, 50%!'), '10\u00FE12, 50%!');
  assert.equal(toFont('10-12', { family: 'scribe' }), '10-12');
  assert.equal(fml('"ഓഫർ" കട’'), '""Hm^À\'\' IS\'');
  assert.equal(fml('൧൨൩…'), '123...');
});

test('₹ works only where the family has it', () => {
  assert.equal(toFont('₹499', { family: 'scribe' }), '$499');
  assert.deepEqual(review(segments('₹499', { family: 'fml' })).other, ['₹499']);
});

test('older ways of typing give the same result', () => {
  assert.equal(fml('അവന്\u200D'), fml('അവൻ'));
  assert.equal(fml('ക\u0D46\u0D3Eണ്ട്'), fml('കൊണ്ട്'));
  assert.equal(fml('എൻ\u0D4Dറെ'), fml('എന്റെ'));
});

test('a chandrakkala that was kept visible stays visible', () => {
  const word = 'സോഫ്റ്റ്\u200Cവെയർ';
  assert.equal(toUnicode(fml(word), { family: 'fml' }), word);
  assert.equal(toUnicode(fml('സ്മിത'), { family: 'fml' }), 'സ്മിത');
});

test('text typed by hand for old fonts', () => {
  assert.equal(toUnicode('ae-bmfw', { family: 'mltt' }), 'മലയാളം', 'the blank - key is dropped');
  assert.equal(toUnicode('{t]aw', { family: 'fml' }), 'പ്രേമം', 'the two halves in the other order');
  assert.equal(toUnicode('\uF061\uF065', { family: 'fml' }), 'മല', 'copied from an app that uses the symbol range');
});

test('every letter, conjunct and sign survives the trip to font text and back', () => {
  const signs = ['', 'ാ', 'ി', 'ീ', 'ു', 'ൂ', 'ൃ', '\u0D46', '\u0D47', '\u0D48', '\u0D4A', '\u0D4B', '\u0D4C', V, 'ു' + V, 'ം'];
  const consonants = [...LETTERS.keys()].filter((k) => /^[ക-ഹ]/.test(k));
  for (const family of Object.keys(FAMILIES)) {
    for (const letter of LETTERS.keys()) if (letter !== 'ൿ') assert.equal(toUnicode(toFont(letter, { family }), { family }), letter);
    for (const c of consonants) for (const joined of ['', V + 'ര']) for (const sign of signs) {
      if (joined && c.endsWith('ര')) continue;
      const word = normalize(c + joined + sign), keys = toFont(word, { family });
      assert.equal(toUnicode(keys, { family }), word, `${family}: ${word} -> ${keys}`);
    }
  }
});

test('subtitles: only the words change', () => {
  const srt = '1\r\n00:00:01,000 --> 00:00:03,500\r\n<i>വന്നു</i> {\\an8}\r\n';
  assert.equal(fml(srt), '1\r\n00:00:01,000 --> 00:00:03,500\r\n<i>h¶p</i> {\\an8}\r\n');
  assert.equal(toUnicode(fml(srt), { family: 'fml' }), srt);
  assert.deepEqual(review(segments(srt, {})).other, []);
});

test('a letter the font lacks is split, or reported when it cannot be', () => {
  const without = (...codes) => ({ font: { has: (c) => !codes.includes(c), nda: 0xAD, hyphen: 0xFE } });
  assert.equal(toFont('അമ്മ', without(0xBD)), 'Aava');
  assert.equal(toFont('പറ്റി', without(0xE4)), ']Án', 'the second place for റ്റ');
  assert.deepEqual(review(segments('ഋഷി', without(0x45))).missing, ['ഋ']);
});

test('empty and unusual input', () => {
  assert.equal(fml(''), '');
  assert.equal(toUnicode(''), '');
  assert.equal(fml('\n\t '), '\n\t ');
  assert.deepEqual(review(segments('🎬 സിനിമ', {})).other, ['🎬']);
});
