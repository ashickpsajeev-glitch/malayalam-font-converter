/*
 * Looks inside a font file the person opens: which letters it has, which key shows ണ്ട, and a copy for the preview.
 * Everything happens in memory. The file is never uploaded, changed or saved.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FontFile = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const NDA = 0xAD, HYPHEN = 0xFE, KEY_HYPHEN = 0x2D, SPACE = 0x20;
  const NDA_ELSEWHERE = [0xEF, 0x40, 0x3E, 0xE6];   // where font makers put a second ണ്ട
  const NDA_USUAL = { fml: 0xEF, mlkv: 0x40, scribe: 0x3E, apple: 0x40 };
  const PREVIEW_BASE = 0xE000;                      // the preview copy shows code n at U+E000 + n
  const CP1252 = '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008DŽ\u008F\u0090‘’“”•–—˜™š›œ\u009DžŸ';
  const charFor = (code) => (code >= 0x80 && code <= 0x9F ? CP1252.charCodeAt(code - 0x80) : code);

  /** @param {ArrayBuffer} buffer  the bytes of a .ttf or .otf file */
  function readFont(buffer) {
    const view = new DataView(buffer);
    const tables = readTables(view);
    if (!tables.cmap || !tables.head || !tables.maxp) throw new Error('This is not a usable .ttf or .otf font.');
    const maps = readCharacterMaps(view, tables.cmap.offset);
    if (maps.some((m) => m.glyph(0x0D15))) return { kind: 'unicode', name: readName(view, tables.name) };

    const glyphs = new Array(256).fill(0);
    for (let code = SPACE; code < 256; code++) glyphs[code] = findGlyph(maps, code);
    const outlines = readOutlines(view, tables);

    const blank = outlines(0), stand = outlines(glyphs[0x41]);
    const drawn = (code) => {
      const g = glyphs[code];
      if (!g) return false;
      const o = outlines(g);
      if (!o) return true;                          // .otf outlines are not read; trust the character map
      if (!o.contours || sameBytes(o, blank)) return false;
      return code === 0x41 || !sameBytes(o, stand); // some fonts draw അ wherever a letter is missing
    };

    const has = (code) => code < SPACE || code === SPACE || (code < 256 && drawn(code));
    const name = readName(view, tables.name), family = guessFamily(name);
    // The "v" key draws the chandrakkala, a small mark up high. In an English font it is a letter on the baseline.
    const v = outlines(glyphs[0x76]), a = outlines(glyphs[0x41]);
    if (!family && v && !(v.bottom > 0.3 * a.height)) return { kind: 'english', name };
    const places = [NDA_USUAL[family], ...NDA_ELSEWHERE].filter(Boolean);
    let nda = has(NDA) ? places.find((code) => has(code) && alike(outlines(glyphs[code]), outlines(glyphs[NDA]))) || NDA : 0;
    if (!nda && family === 'fml' && has(NDA_USUAL.fml)) {       // the .otf versions of FML fonts have it only there
      nda = NDA_USUAL.fml;
      glyphs[NDA] = glyphs[nda];
    }
    const dash = outlines(glyphs[HYPHEN]);
    const hyphen = has(HYPHEN) && (!dash || dash.width > dash.height) ? HYPHEN : has(KEY_HYPHEN) ? KEY_HYPHEN : 0;
    return { kind: 'legacy', name, family, has, nda, hyphen, preview: () => previewCopy(view, tables, glyphs) };
  }

  function guessFamily(name) {
    const n = name.toLowerCase().replace(/[^a-z]/g, '');
    if (/^fml/.test(n)) return 'fml';
    if (/^mlkv/.test(n)) return 'mlkv';
    if (/scribe/.test(n)) return 'scribe';
    if (/^applecard/.test(n)) return 'apple';
    if (/^ml/.test(n)) return 'mltt';
    return null;
  }

  function readTables(view) {
    const tag = view.getUint32(0);
    const at = tag === 0x74746366 ? view.getUint32(12) : 0;                       // 'ttcf': use the first font
    const kind = view.getUint32(at);
    if (kind !== 0x00010000 && kind !== 0x4F54544F && kind !== 0x74727565) throw new Error('This is not a .ttf or .otf font.');
    const tables = {};
    for (let i = 0, n = view.getUint16(at + 4); i < n; i++) {
      const p = at + 12 + 16 * i;
      const name = String.fromCharCode(view.getUint8(p), view.getUint8(p + 1), view.getUint8(p + 2), view.getUint8(p + 3));
      const offset = view.getUint32(p + 8);
      if (offset < view.byteLength) tables[name] = { offset, length: Math.min(view.getUint32(p + 12), view.byteLength - offset) };
    }
    return tables;
  }

  function readCharacterMaps(view, start) {
    const maps = [];
    for (let i = 0, n = view.getUint16(start + 2); i < n; i++) {
      const p = start + 4 + 8 * i;
      try {
        const glyph = characterMap(view, start + view.getUint32(p + 4));
        if (glyph) maps.push({ platform: view.getUint16(p), encoding: view.getUint16(p + 2), glyph });
      } catch (e) { /* some old fonts carry a broken extra table; the others still work */ }
    }
    return maps;
  }

  function characterMap(view, at) {
    const format = view.getUint16(at);
    const guard = (fn) => (c) => { try { return fn(c) || 0; } catch (e) { return 0; } };
    if (format === 0) return guard((c) => (c < 256 ? view.getUint8(at + 6 + c) : 0));
    if (format === 6) {
      const first = view.getUint16(at + 6), count = view.getUint16(at + 8);
      return guard((c) => (c >= first && c < first + count ? view.getUint16(at + 10 + 2 * (c - first)) : 0));
    }
    if (format === 4) {
      const segments = view.getUint16(at + 6) / 2, ends = at + 14, starts = ends + 2 * segments + 2;
      const deltas = starts + 2 * segments, ranges = deltas + 2 * segments;
      return guard((c) => {
        for (let i = 0; i < segments; i++) {
          if (c > view.getUint16(ends + 2 * i)) continue;
          const from = view.getUint16(starts + 2 * i);
          if (c < from) return 0;
          const delta = view.getUint16(deltas + 2 * i), range = view.getUint16(ranges + 2 * i);
          if (!range) return (c + delta) & 0xFFFF;
          const g = view.getUint16(ranges + 2 * i + range + 2 * (c - from));
          return g ? (g + delta) & 0xFFFF : 0;
        }
        return 0;
      });
    }
    if (format === 12) {
      const groups = view.getUint32(at + 12);
      return guard((c) => {
        for (let i = 0, p = at + 16; i < groups; i++, p += 12) {
          const from = view.getUint32(p);
          if (c >= from && c <= view.getUint32(p + 4)) return view.getUint32(p + 8) + c - from;
        }
        return 0;
      });
    }
    return null;
  }

  /** The glyph an app shows for a code: symbol fonts keep it at U+F000 + code, the others at the Latin character. */
  function findGlyph(maps, code) {
    const rank = (m) => (m.platform === 3 && m.encoding === 0 ? 0 : m.platform === 3 ? 1 : m.platform === 0 ? 2 : 3);
    for (const m of [...maps].sort((a, b) => rank(a) - rank(b))) {
      const tries = rank(m) === 0 ? [0xF000 + code, code] : rank(m) === 3 ? [code] : [charFor(code), code, 0xF000 + code];
      for (const c of tries) { const g = m.glyph(c); if (g) return g; }
    }
    return 0;
  }

  const EMPTY = { contours: 0, width: 0, height: 0, bottom: 0, bytes: new Uint8Array(0) };

  function readOutlines(view, tables) {
    if (!tables.glyf || !tables.loca) return () => null;
    const long = view.getInt16(tables.head.offset + 50) === 1;
    const at = (g) => (long ? view.getUint32(tables.loca.offset + 4 * g) : 2 * view.getUint16(tables.loca.offset + 2 * g));
    return (g) => {
      try {
        const from = tables.glyf.offset + at(g), length = at(g + 1) - at(g);
        if (length <= 0) return EMPTY;
        return {
          contours: view.getInt16(from),
          width: view.getInt16(from + 6) - view.getInt16(from + 2),
          height: view.getInt16(from + 8) - view.getInt16(from + 4),
          bottom: view.getInt16(from + 4),
          bytes: new Uint8Array(view.buffer, view.byteOffset + from, length),
        };
      } catch (e) { return EMPTY; }
    };
  }

  const sameBytes = (a, b) => Boolean(a && b && a.bytes.length && a.bytes.length === b.bytes.length && a.bytes.every((x, i) => x === b.bytes[i]));
  const close = (a, b) => Math.abs(a - b) <= 0.04 * Math.max(a, b, 1);
  const alike = (a, b) => Boolean(a && b && a.contours === b.contours && close(a.width, b.width) && close(a.height, b.height));

  function readName(view, table) {
    if (!table) return '';
    try {
      const count = view.getUint16(table.offset + 2), strings = table.offset + view.getUint16(table.offset + 4);
      let best = '';
      for (let i = 0; i < count; i++) {
        const p = table.offset + 6 + 12 * i;
        if (view.getUint16(p + 6) !== 1) continue;                                 // 1 = family name
        const wide = view.getUint16(p) !== 1;
        let text = '';
        for (let k = 0, n = view.getUint16(p + 8), s = strings + view.getUint16(p + 10); k < n; k += wide ? 2 : 1) {
          text += String.fromCharCode(wide ? view.getUint16(s + k) : view.getUint8(s + k));
        }
        if (text && (wide || !best)) best = text;
      }
      return best.replace(/\0/g, '').trim();
    } catch (e) { return ''; }
  }

  /*
   * Browsers hide the soft hyphen (where ണ്ട lives) and refuse some old fonts, so the preview uses a clean copy:
   * the same outlines, with a new character map and new small housekeeping tables.
   */
  function previewCopy(view, tables, glyphs) {
    const copy = (name) => new Uint8Array(view.buffer.slice(view.byteOffset + tables[name].offset, view.byteOffset + tables[name].offset + tables[name].length));
    const out = {};
    for (const name of ['CFF ', 'cvt ', 'fpgm', 'glyf', 'head', 'hhea', 'hmtx', 'loca', 'maxp', 'prep']) if (tables[name]) out[name] = copy(name);
    const unitsPerEm = view.getUint16(tables.head.offset + 18);
    repairWidths(out, glyphs[SPACE], unitsPerEm);
    out.cmap = previewMap(glyphs);
    out.name = new Uint8Array([0, 0, 0, 0, 0, 6]);
    out.post = bytes(32, (v) => { v.setUint32(0, 0x00030000); v.setInt16(8, -100); v.setInt16(10, 50); });
    out['OS/2'] = bytes(96, (v) => {
      const up = view.getInt16(tables.hhea.offset + 4), down = Math.abs(view.getInt16(tables.hhea.offset + 6));
      v.setUint16(0, 3); v.setUint16(4, 400); v.setUint16(6, 5);
      v.setUint16(62, 0x0040); v.setUint16(64, SPACE); v.setUint16(66, PREVIEW_BASE + 0xFF);
      v.setInt16(68, up); v.setInt16(70, -down); v.setUint16(74, up); v.setUint16(76, down);
    });
    return assemble(out, view.getUint32(0) === 0x4F54544F ? 0x4F54544F : 0x00010000);
  }

  /** Some of these fonts store negative widths, which push the next letter off the line. */
  function repairWidths(out, space, unitsPerEm) {
    if (!out.hhea || !out.hmtx) return;
    const count = new DataView(out.hhea.buffer).getUint16(34), widths = new DataView(out.hmtx.buffer);
    for (let g = 0; g < count && 4 * g + 4 <= widths.byteLength; g++) {
      const width = widths.getUint16(4 * g);
      if (g === space && (width === 0 || width > 2 * unitsPerEm)) widths.setUint16(4 * g, unitsPerEm >> 2);
      else if (width > 3 * unitsPerEm) widths.setUint16(4 * g, 0);
    }
  }

  function previewMap(glyphs) {
    const first = PREVIEW_BASE + SPACE, last = PREVIEW_BASE + 0xFF, count = last - first + 1;
    const length = 16 + 8 * 3 + 2 * count;
    return bytes(12 + length, (v) => {
      v.setUint16(2, 1); v.setUint16(4, 3); v.setUint16(6, 1); v.setUint32(8, 12);
      const words = [4, length, 0, 6, 4, 1, 2, SPACE, last, 0xFFFF, 0, SPACE, first, 0xFFFF, (glyphs[SPACE] - SPACE) & 0xFFFF, 0, 1, 0, 4, 0];
      words.forEach((w, i) => v.setUint16(12 + 2 * i, w));
      for (let i = 0; i < count; i++) v.setUint16(12 + 2 * words.length + 2 * i, glyphs[SPACE + i]);
    });
  }

  function bytes(length, fill) {
    const array = new Uint8Array(length);
    fill(new DataView(array.buffer));
    return array;
  }

  function assemble(parts, kind) {
    const names = Object.keys(parts).sort();
    const power = Math.floor(Math.log2(names.length));
    let offset = 12 + 16 * names.length;
    const total = names.reduce((sum, n) => sum + ((parts[n].length + 3) & ~3), offset);
    const array = new Uint8Array(total), v = new DataView(array.buffer);
    v.setUint32(0, kind); v.setUint16(4, names.length);
    v.setUint16(6, 16 * 2 ** power); v.setUint16(8, power); v.setUint16(10, 16 * names.length - 16 * 2 ** power);
    names.forEach((name, i) => {
      array.set(parts[name], offset);
      const size = (parts[name].length + 3) & ~3, p = 12 + 16 * i;
      let sum = 0;
      for (let k = 0; k < size; k += 4) sum = (sum + v.getUint32(offset + k)) >>> 0;
      for (let k = 0; k < 4; k++) array[p + k] = name.charCodeAt(k);
      v.setUint32(p + 4, sum); v.setUint32(p + 8, offset); v.setUint32(p + 12, parts[name].length);
      offset += size;
    });
    return array.buffer;
  }

  /** Text for the preview copy: font codes move to U+E000, everything else stays as it is. */
  function previewText(pieces) {
    return pieces.map((p) => (p.codes
      ? p.codes.map((c) => (c < 0x21 ? String.fromCharCode(c) : String.fromCharCode(PREVIEW_BASE + c))).join('')
      : p.kind === 'verbatim' ? '' : p.text)).join('');
  }

  return { readFont, previewText, guessFamily };
});
