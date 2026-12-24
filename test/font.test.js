'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFont, previewText, guessFamily } = require('../js/font.js');
const { toFont, segments, review } = require('../js/converter.js');

// No real font is included in this project, so the tests draw their own: every letter is a box.
const box = (width, height, bottom = 0) => {
  const g = Buffer.alloc(10 + 2 + 2 + 4 + 16);
  g.writeInt16BE(1, 0);
  [0, bottom, width, bottom + height].forEach((v, i) => g.writeInt16BE(v, 2 + 2 * i));
  g.writeUInt16BE(3, 10);
  g.fill(1, 14, 18);
  [0, width, 0, -width, bottom, 0, height, 0].forEach((v, i) => g.writeInt16BE(v, 18 + 2 * i));
  return Buffer.concat([g, Buffer.alloc((4 - (g.length % 4)) % 4)]);
};

function makeFont({ name, symbol = false, shapes }) {
  const codes = Object.keys(shapes).map(Number).sort((a, b) => a - b);
  const glyphs = [box(11, 11), ...codes.map((c) => shapes[c])];
  const loca = Buffer.alloc(4 * (glyphs.length + 1));
  let at = 0;
  glyphs.forEach((g, i) => { loca.writeUInt32BE(at, 4 * i); at += g.length; });
  loca.writeUInt32BE(at, 4 * glyphs.length);

  const head = Buffer.alloc(54); head.writeUInt16BE(1000, 18); head.writeInt16BE(1, 50);
  const hhea = Buffer.alloc(36); hhea.writeInt16BE(800, 4); hhea.writeInt16BE(-200, 6); hhea.writeUInt16BE(glyphs.length, 34);
  const maxp = Buffer.alloc(32); maxp.writeUInt16BE(glyphs.length, 4);
  const hmtx = Buffer.alloc(4 * glyphs.length); glyphs.forEach((_, i) => hmtx.writeUInt16BE(500, 4 * i));

  const n = codes.length + 1, map = Buffer.alloc(16 + 8 * n);
  [4, map.length, 0, 2 * n, 0, 0, 0].forEach((v, i) => map.writeUInt16BE(v, 2 * i));
  const chars = [...codes.map((c) => (symbol ? 0xF000 + c : c)), 0xFFFF];
  chars.forEach((c, i) => {
    map.writeUInt16BE(c, 14 + 2 * i);
    map.writeUInt16BE(c, 16 + 2 * n + 2 * i);
    map.writeUInt16BE(c === 0xFFFF ? 1 : (i + 1 - c) & 0xFFFF, 16 + 4 * n + 2 * i);
  });
  const cmap = Buffer.concat([Buffer.from([0, 0, 0, 1, 0, 3, 0, symbol ? 0 : 1, 0, 0, 0, 12]), map]);

  const label = Buffer.from(name, 'utf16le').swap16(), record = Buffer.alloc(18);
  [0, 1, 18, 3, 1, 0x409, 1, label.length, 0].forEach((v, i) => record.writeUInt16BE(v, 2 * i));

  const tables = { cmap, glyf: Buffer.concat(glyphs), head, hhea, hmtx, loca, maxp, name: Buffer.concat([record, label]) };
  const names = Object.keys(tables), start = Buffer.alloc(12 + 16 * names.length), body = [];
  start.writeUInt32BE(0x00010000, 0); start.writeUInt16BE(names.length, 4);
  let offset = start.length;
  names.forEach((t, i) => {
    const data = Buffer.concat([tables[t], Buffer.alloc((4 - (tables[t].length % 4)) % 4)]);
    start.write(t, 12 + 16 * i, 'latin1');
    start.writeUInt32BE(offset, 12 + 16 * i + 8); start.writeUInt32BE(tables[t].length, 12 + 16 * i + 12);
    body.push(data); offset += data.length;
  });
  const all = Buffer.concat([start, ...body]);
  return all.buffer.slice(all.byteOffset, all.byteOffset + all.length);
}

const letters = (extra) => {
  const shapes = {};
  for (let c = 0x41; c <= 0x7B; c++) shapes[c] = box(300 + c, 500);
  for (let c = 0xA1; c <= 0xE4; c++) shapes[c] = box(500 + c, 500 + c);
  shapes[0x76] = box(60, 40, 600);       // chandrakkala: small and high
  shapes[0xFE] = box(200, 30, 200);      // hyphen: wide and thin
  return { ...shapes, ...extra };
};

test('finds the second ണ്ട, the hyphen and the family', () => {
  const nda = box(900, 520);
  const font = readFont(makeFont({ name: 'FML-TTTest', shapes: letters({ 0xAD: nda, 0xEF: nda }) }));
  assert.equal(font.kind, 'legacy');
  assert.equal(font.family, 'fml');
  assert.equal(font.nda, 0xEF);
  assert.equal(font.hyphen, 0xFE);
  assert.equal(toFont('കണ്ട', { font }), 'I\u00EF');
});

test('ണ്ട that exists only at the second place is still found', () => {
  const shapes = letters({ 0xEF: box(900, 520) });
  delete shapes[0xAD];
  const font = readFont(makeFont({ name: 'FML-TTTest', shapes }));
  assert.equal(font.nda, 0xEF);
  assert.equal(toFont('കണ്ട', { font }), 'I\u00EF');
});

test('follows the font, not the family, when they disagree', () => {
  const font = readFont(makeFont({ name: 'ML-KV-Test', symbol: true, shapes: letters({ 0x40: box(200, 700) }) }));
  assert.equal(font.family, 'mlkv');
  assert.equal(font.nda, 0xAD);
  assert.equal(toFont('കണ്ട', { family: 'mlkv', font }), 'I\u00AD');
});

test('letters that are absent, blank or only a stand-in count as missing', () => {
  const shapes = letters({ 0xBD: Buffer.alloc(0) });
  delete shapes[0x51];
  shapes[0x56] = shapes[0x41];
  const font = readFont(makeFont({ name: 'Scribe-ML-Test', shapes }));
  assert.deepEqual([0x41, 0x51, 0x56, 0xBD].map(font.has), [true, false, false, false]);
  assert.equal(toFont('അമ്മ', { family: 'scribe', font }), 'Aava');
  assert.deepEqual(review(segments('ഝഷം', { family: 'scribe', font })).missing, ['ഝ']);
});

test('Unicode and English fonts are recognised', () => {
  assert.equal(readFont(makeFont({ name: 'Test Unicode', shapes: { 0x0D15: box(400, 400) } })).kind, 'unicode');
  assert.equal(readFont(makeFont({ name: 'Test Sans', shapes: letters({ 0x76: box(300, 500) }) })).kind, 'english');
});

test('the preview copy is a complete font', () => {
  const copy = Buffer.from(readFont(makeFont({ name: 'ML-TTTest', shapes: letters() })).preview());
  const tags = Array.from({ length: copy.readUInt16BE(4) }, (_, i) => copy.toString('latin1', 12 + 16 * i, 16 + 16 * i));
  assert.deepEqual(tags, ['OS/2', 'cmap', 'glyf', 'head', 'hhea', 'hmtx', 'loca', 'maxp', 'name', 'post']);
  assert.equal(previewText(segments('മല YouTube', { family: 'mltt' })), '\uE061\uE065 YouTube');
});

test('files that are not fonts are refused', () => {
  assert.throws(() => readFont(new Uint8Array(64).buffer), /not a \.ttf or \.otf font/);
  assert.throws(() => readFont(new ArrayBuffer(3)));
});

test('family names', () => {
  const names = { 'FML-TTKarthika': 'fml', 'ML-TTKarthika': 'mltt', 'ML-KV-Shamil': 'mlkv', 'Scribe-ML-Classic': 'scribe', 'Apple cards Adhil 1': 'apple', Arial: null };
  for (const [name, family] of Object.entries(names)) assert.equal(guessFamily(name), family, name);
});
