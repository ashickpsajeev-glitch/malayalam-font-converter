/*
 * Unicode Malayalam <-> text for FML / ML-TT style fonts.
 *
 * These older fonts draw Malayalam letters on ordinary keyboard and Latin-1 codes ("A" draws അ, "I" draws ക),
 * so Unicode text has to be re-spelled before it can be shown in them.
 * No DOM and no dependencies: works in the browser and in Node.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FontText = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const VIRAMA = '\u0D4D';
  const ZWNJ = '\u200C';

  // Each entry is a letter followed by its code in hex. "E4|C1" means: use E4, or C1 if the font has no E4.
  const TABLE = `
    അ41 ആ42 ഇ43 ഈ4375 ഉ44 ഊ4475 ഋ45 എ46 ഏ47 ഐ7346 ഒ48 ഓ486D ഔ4875
    ക49 ഖ4A ഗ4B ഘ4C ങ4D ച4E ഛ4F ജ50 ഝ51 ഞ52 ട53 ഠ54 ഡ55 ഢ56 ണ57 ത58 ഥ59 ദ5A ധ5B ന5C പ5D ഫ5E ബ5F ഭ60
    മ61 യ62 ര63 റ64 ല65 ള66 ഴ67 വ68 ശ69 ഷ6A സ6B ഹ6C
    ൺAC ൻB3 ർC0 ൽC2 ൾC4 ൿ4976
    ക്കA1 ക്ലA2 ക്ഷA3 ഗ്ഗA4 ഗ്ലA5 ങ്കA6 ങ്ങA7 ച്ചA8 ഞ്ചA9 ഞ്ഞAA ട്ടAB ണ്ടAD ണ്ണAE ത്തAF ത്ഥB0 ദ്ദB1 ദ്ധB2
    ന്തB4 ന്ദB5 ന്നB6 ന്മB7 പ്പB8 പ്ലB9 ബ്ബBA ബ്ലBB മ്പBC മ്മBD മ്ലBE യ്യBF റ്റE4|C1 ല്ലC3 ള്ളC5 വ്വC6 ശ്ലC7
    ശ്ശC8 സ്ലC9 സ്സCA ഹ്ലCB സ്റ്റCC ഡ്ഡCD ക്ടCE ബ്ധCF ബ്ദD0 ച്ഛD1 ഹ്മD2 ഹ്നD3 ന്ധD4 ത്സD5 ജ്ജD6 ണ്മD7
    സ്ഥD8 ന്ഥD9 ജ്ഞDA ത്ഭDB ഗ്മDC ശ്ചDD ണ്ഡDE ത്മDF ക്തE0 ഗ്നE1 ന്റE2 ഷ്ടE3`;

  const NDA = 0xAD;            // ണ്ട: this code is the Unicode soft hyphen, which many apps hide
  const YA_SIGN = 0x79, VA_SIGN = 0x7A, RA_SIGN = 0x7B, E_SIGN = 0x73, EE_SIGN = 0x74;

  // Signs drawn after the letter.
  const AFTER = {
    'ാ': 0x6D, 'ി': 0x6E, 'ീ': 0x6F, 'ു': 0x70, 'ൂ': 0x71, 'ൃ': 0x72, 'ൄ': 0x72, 'ൗ': 0x75,
    [VIRAMA]: 0x76, 'ം': 0x77, 'ഃ': 0x78,
  };
  // Signs that have a part drawn before the letter: [before, after].
  const AROUND = {
    '\u0D46': [[E_SIGN], []], '\u0D47': [[EE_SIGN], []], '\u0D48': [[E_SIGN, E_SIGN], []],         // െ േ ൈ
    '\u0D4A': [[E_SIGN], [0x6D]], '\u0D4B': [[EE_SIGN], [0x6D]], '\u0D4C': [[E_SIGN], [0x75]],     // ൊ ോ ൌ
  };

  /*
   * Where the font families differ. Counted in 555 fonts, see README.
   *   nda     the code that shows ണ്ട without relying on the soft hyphen (ML-TT has no second place for it)
   *   hyphen  the code of a visible hyphen; the "-" key is blank in every family except Scribe
   *   dollar  what the "$" key draws in most fonts of the family
   */
  const FAMILIES = {
    fml: { label: 'FML', nda: 0xEF, hyphen: 0xFE, dollar: '×' },
    mltt: { label: 'ML-TT', nda: NDA, hyphen: 0xFE, dollar: '×' },
    mlkv: { label: 'ML-KV', nda: 0x40, hyphen: 0xFE, dollar: '•' },
    scribe: { label: 'Scribe', nda: 0x3E, hyphen: 0x2D, dollar: '₹' },
    apple: { label: 'Apple Cards', nda: 0x40, hyphen: 0xFE, dollar: '•' },
  };

  const LETTERS = new Map();   // letter or conjunct -> list of alternatives, each a list of codes
  const BY_CODE = new Map();   // code -> letter or conjunct
  for (const entry of TABLE.trim().split(/\s+/)) {
    const [, letter, hex] = /^([^0-9A-F]+)([0-9A-F|]+)$/.exec(entry);
    const choices = hex.split('|').map((h) => h.match(/../g).map((x) => parseInt(x, 16)));
    LETTERS.set(letter, choices);
    for (const codes of choices) if (codes.length === 1) BY_CODE.set(codes[0], letter);
  }

  const isConsonant = (c) => c >= 'ക' && c <= 'ഹ' && c !== 'ഩ';
  const isMalayalam = (c) => (c >= '\u0D00' && c <= '\u0D7F') || c === ZWNJ || c === '\u200D';
  const SAME = new Set('0123456789.,!?:;()%+=/*&');   // drawn as themselves by these fonts
  const DASHES = new Set('-\u2010\u2011\u2012\u2013\u2014\u2212');
  const QUOTES = new Set('"\'\u2018\u2019\u201C\u201D');
  const OPEN_QUOTE = 0x22, CLOSE_QUOTE = 0x27;        // the " and ' keys draw ‘ and ’
  const TIMING = /^\s*\d{1,2}:\d{2}:\d{2}[,.]\d{1,3}\s*-->/;
  const TAG = /(<\/?(?:i|b|u|font)\b[^<>]*>|\{\\[^{}]*\})/i;
  const isSubtitle = (text) => text.split('\n').some((line) => TIMING.test(line));

  /** One spelling for text that can be typed in several ways: old chillus, split vowel signs, Malayalam digits. */
  function normalize(text) {
    return String(text).normalize('NFC')
      .replace(/[൦-൯]/g, (d) => String(d.charCodeAt(0) - 0x0D66))
      .replace(/([ണനരലളക])\u0D4D\u200D/g, (_, c) => ({ 'ണ': 'ൺ', 'ന': 'ൻ', 'ര': 'ർ', 'ല': 'ൽ', 'ള': 'ൾ', 'ക': 'ൿ' })[c])
      .replace(/ൻ\u0D4Dറ/g, 'ന\u0D4Dറ')
      .replace(/ൎ/g, 'ർ')
      .replace(/\u00A0/g, ' ');
  }

  function settings(options) {
    const o = options || {};
    const family = FAMILIES[o.family] || FAMILIES.fml;
    const font = o.font || null;   // what js/font.js found out about the user's own font file
    const nda = font && font.nda ? font.nda : family.nda;
    return {
      nda,
      hyphen: font && font.hyphen ? font.hyphen : family.hyphen,
      dollar: family.dollar,
      has: (code) => (code === NDA ? !o.splitNda && (!font || Boolean(font.nda)) : !font || font.has(code)),
      char: (code) => String.fromCharCode(code === NDA ? nda : code),
    };
  }

  /** Codes for a run of joined consonants; parts the font cannot join are kept apart by a visible chandrakkala. */
  function stack(consonants, set) {
    const parts = [];
    let i = 0;
    while (i < consonants.length) {
      let found = null, j = consonants.length;
      for (; j > i; j--) {
        const choices = LETTERS.get(consonants.slice(i, j).join(VIRAMA)) || [];
        found = choices.find((codes) => codes.every(set.has));
        if (found) break;
      }
      parts.push(found || null);
      i = found ? j : i + 1;
    }
    return parts;
  }

  /** Reads one syllable that starts with a consonant at s[i]. */
  function syllable(s, i, set) {
    const start = i;
    const consonants = [s[i]];
    const after = [];
    let ra = false;
    i++;
    while (s[i] === VIRAMA && i + 1 < s.length && isConsonant(s[i + 1])) {
      const next = s[i + 1], last = consonants[consonants.length - 1];
      const moreFollow = s[i + 2] === VIRAMA && i + 3 < s.length && isConsonant(s[i + 3]);
      if (next === 'ര' && last !== 'ര') ra = true;
      else if ((next === 'യ' || next === 'വ') && last !== next && !moreFollow) after.push(next === 'യ' ? YA_SIGN : VA_SIGN);
      else consonants.push(next);
      i += 2;
    }
    const parts = stack(consonants, set);
    let before = [];
    if (AROUND[s[i]]) {
      before = AROUND[s[i]][0];
      after.push(...AROUND[s[i]][1]);
      i++;
    }
    while (i < s.length && AFTER[s[i]]) after.push(AFTER[s[i++]]);
    if (parts.includes(null)) return { end: i, codes: null, text: s.slice(start, i) };
    const lead = parts.slice(0, -1).flatMap((p) => [...p, AFTER[VIRAMA]]);
    return { end: i, text: s.slice(start, i), codes: [...lead, ...before, ...(ra ? [RA_SIGN] : []), ...parts[parts.length - 1], ...after] };
  }

  /**
   * Splits Unicode text into pieces, each with the text to paste for it.
   *   kind 'letter'   a Malayalam syllable
   *        'same'     digits, spaces and punctuation the font can draw
   *        'other'    English and anything else that needs a different font (left unchanged)
   *        'missing'  a Malayalam letter this font does not have (left unchanged)
   *        'verbatim' subtitle timing lines and tags (left unchanged, not shown on screen)
   */
  function segments(text, options) {
    const set = settings(options);
    const s = normalize(text);
    if (!isSubtitle(s)) return pieces(s, set);
    const out = [];
    s.split('\n').forEach((line, n) => {
      if (n) out.push({ kind: 'same', text: '\n', keys: '\n', codes: [10] });
      if (TIMING.test(line)) { out.push(verbatim(line)); return; }
      for (const part of line.split(TAG)) {
        if (TAG.test(part)) out.push(verbatim(part));
        else if (part) out.push(...pieces(part, set));
      }
    });
    return out;
  }

  const verbatim = (text) => ({ kind: 'verbatim', text, keys: text, codes: null });

  function pieces(s, set) {
    const out = [];
    const add = (kind, t, codes) => out.push({ kind, text: t, codes, keys: codes ? codes.map(set.char).join('') : t });
    const letter = (t, codes) => (codes && codes.every(set.has) ? add('letter', t, codes) : add('missing', t, null));
    let i = 0;
    while (i < s.length) {
      const c = s[i];
      if (isConsonant(c)) {
        const syl = syllable(s, i, set);
        letter(syl.text, syl.codes);
        i = syl.end;
      } else if (LETTERS.has(c)) {                       // vowels and chillus
        let codes = LETTERS.get(c)[0], end = i + 1;
        while (end < s.length && AFTER[s[end]]) codes = codes.concat(AFTER[s[end++]]);
        letter(s.slice(i, end), codes);
        i = end;
      } else if (AFTER[c] || AROUND[c]) {                // a sign with no letter before it
        letter(c, AROUND[c] ? [...AROUND[c][0], ...AROUND[c][1]] : [AFTER[c]]);
        i++;
      } else if (c === ZWNJ || c === '\u200D') {
        i++;
      } else if (/\s/.test(c)) {
        add('same', c, [c.charCodeAt(0)]);
        i++;
      } else {
        let end = i;
        while (end < s.length && !isMalayalam(s[end]) && !/\s/.test(s[end])) end++;
        if (end === i) { add('missing', c, null); i++; continue; }   // rare Malayalam signs with no place in these fonts
        plain(s.slice(i, end), s[i - 1], set, add);
        i = end;
      }
    }
    return out;
  }

  /** A run with no Malayalam and no spaces: "2024", "YouTube-", "(T-Shirt)", "₹499". */
  function plain(run, previous, set, add) {
    const chars = Array.from(run);
    const foreign = (c) => !SAME.has(c) && !DASHES.has(c) && !QUOTES.has(c) && c !== '…' && c !== set.dollar;
    const core = chars.map((c) => foreign(c) || /\d/.test(c));
    let from = chars.length, to = chars.length;
    if (chars.some(foreign)) { from = core.indexOf(true); to = core.lastIndexOf(true) + 1; }
    const mark = (list, before) => list.forEach((c, n) => {
      const prev = n ? list[n - 1] : before;
      const codes = markCodes(c, prev, set);
      if (codes.every(set.has)) add('same', c, codes); else add('other', c, null);
    });
    mark(chars.slice(0, from), previous);
    if (from < to) add('other', chars.slice(from, to).join(''), null);
    mark(chars.slice(to), chars[to - 1]);
  }

  function markCodes(c, prev, set) {
    if (DASHES.has(c)) return [set.hyphen];
    if (c === set.dollar) return [0x24];
    if (c === '…') return [0x2E, 0x2E, 0x2E];
    if (QUOTES.has(c)) {
      const opens = c === '\u2018' || c === '\u201C' || ((c === '"' || c === '\'') && (!prev || /[\s([{\u2018\u201C]/.test(prev)));
      const code = opens ? OPEN_QUOTE : CLOSE_QUOTE;
      return c === '"' || c === '\u201C' || c === '\u201D' ? [code, code] : [code];
    }
    return [c.charCodeAt(0)];
  }

  /** Unicode Malayalam -> the text to paste into an app that has the old font selected. */
  function toFont(text, options) {
    return segments(text, options).map((p) => p.keys).join('');
  }

  const SIGN_BY_CODE = new Map(Object.entries(AFTER).filter(([sign]) => sign !== 'ൄ').map(([sign, code]) => [code, sign]));
  const LONG_VOWEL = { '\u0D07\u0D57': '\u0D08', '\u0D09\u0D57': '\u0D0A', '\u0D12\u0D3E': '\u0D13', '\u0D12\u0D57': '\u0D14' };   // ഈ ഊ ഓ ഔ
  const JOINED_SIGN = { '\u0D46\u0D3E': '\u0D4A', '\u0D47\u0D3E': '\u0D4B', '\u0D46\u0D57': '\u0D4C' };                       // ൊ ോ ൌ

  /** Text typed for an old font -> Unicode Malayalam. */
  function toUnicode(text, options) {
    const set = settings(options);
    const s = String(text);
    const subtitle = isSubtitle(s);
    return s.split('\n').map((line) => {
      if (!subtitle) return lineToUnicode(line, set);
      if (TIMING.test(line)) return line;
      return line.split(TAG).map((part) => (TAG.test(part) ? part : lineToUnicode(part, set))).join('');
    }).join('\n');
  }

  function lineToUnicode(line, set) {
    const chars = Array.from(line);
    const codes = chars.map((ch) => {
      let code = ch.codePointAt(0);
      if (code >= 0xF020 && code <= 0xF0FF) code -= 0xF000;     // copied from an app that uses the symbol range
      return code === set.nda ? NDA : code;
    });
    const units = [];                                           // { text, codes, joins } joins = ends in a chandrakkala
    let i = 0;
    while (i < codes.length) {
      const unit = readUnit(codes, i);
      if (unit) { units.push(unit); i = unit.end; continue; }
      units.push({ text: markText(codes, i, chars[i], set), codes: null });
      i += (codes[i] === OPEN_QUOTE || codes[i] === CLOSE_QUOTE) && codes[i + 1] === codes[i] ? 2 : 1;
    }
    let out = '';
    units.forEach((unit, n) => {
      const before = units[n - 1];
      // Keep a chandrakkala visible where the writer kept it visible: സോഫ്റ്റ്‌വെയർ, not സോഫ്റ്റ്വെയർ.
      if (before && before.joins && unit.consonant && !spelledAs(before.text + unit.text, [...before.codes, ...unit.codes])) out += ZWNJ;
      out += unit.text;
    });
    return out;
  }

  const PLAIN = settings({ family: 'mltt' });
  function spelledAs(text, codes) {
    const got = pieces(text, PLAIN).flatMap((p) => p.codes || []);
    const same = (code) => (code === 0xC1 ? 0xE4 : code);
    return got.length === codes.length && got.every((code, n) => same(code) === same(codes[n]));
  }

  /** One vowel or consonant with everything attached to it, in the order these fonts store it. */
  function readUnit(codes, start) {
    let i = start, sign = '', ra = false, lead = [];
    for (let n = 0; n < 2; n++) {                               // ്ര is found on either side of െ and േ in old files
      if (codes[i] === RA_SIGN && !ra) { ra = true; i++; }
      if (sign) continue;
      if (codes[i] === E_SIGN && codes[i + 1] === E_SIGN) { sign = 'ൈ'; lead = [E_SIGN, E_SIGN]; i += 2; }
      else if (codes[i] === E_SIGN) { sign = 'െ'; lead = [E_SIGN]; i++; }
      else if (codes[i] === EE_SIGN) { sign = 'േ'; lead = [EE_SIGN]; i++; }
    }
    let base = BY_CODE.get(codes[i]);
    if (!base) return null;
    const consonant = isConsonant(base[0]);
    if (!consonant) {
      if (ra || (sign && !(sign === 'െ' && base === 'എ'))) return null;
      i++;
      if (sign) base = 'ഐ';
      const longer = LONG_VOWEL[base + (SIGN_BY_CODE.get(codes[i]) || ' ')];
      if (longer) { base = longer; i++; }
      while (SIGN_BY_CODE.has(codes[i])) base += SIGN_BY_CODE.get(codes[i++]);
      return { text: base, codes: codes.slice(start, i), end: i, consonant: false, joins: false };
    }
    const at = i++;
    let text = base + (ra ? VIRAMA + 'ര' : '');
    while (codes[i] === YA_SIGN || codes[i] === VA_SIGN) text += VIRAMA + (codes[i++] === YA_SIGN ? 'യ' : 'വ');
    const joined = JOINED_SIGN[sign + (SIGN_BY_CODE.get(codes[i]) || ' ')];
    if (joined) { text += joined; i++; } else text += sign;
    const plainEnd = !sign;
    let signs = '';
    while (SIGN_BY_CODE.has(codes[i])) signs += SIGN_BY_CODE.get(codes[i++]);
    return { text: text + signs, codes: [...lead, ...(ra ? [RA_SIGN] : []), ...codes.slice(at, i)], end: i, consonant: true, joins: plainEnd && signs === VIRAMA };
  }

  /** Anything that is not a letter: stray signs, quotes, hyphens, digits, spaces. */
  function markText(codes, i, char, set) {
    const code = codes[i];
    if (code === OPEN_QUOTE) return codes[i + 1] === code ? '\u201C' : '\u2018';
    if (code === CLOSE_QUOTE) return codes[i + 1] === code ? '\u201D' : '\u2019';
    if (code === set.hyphen || code === 0xFE) return '-';
    if (code === 0x2D) return '';                               // blank in these fonts; typists used it as a hidden break
    if (code === 0x24) return set.dollar;
    if (code === E_SIGN) return 'െ';
    if (code === EE_SIGN) return 'േ';
    if (code === RA_SIGN) return VIRAMA + 'ര';
    if (code === YA_SIGN) return VIRAMA + 'യ';
    if (code === VA_SIGN) return VIRAMA + 'വ';
    return SIGN_BY_CODE.get(code) || char;
  }

  /** What the person should know before pasting. */
  function review(list) {
    const words = (kind) => [...new Set(list.filter((p) => p.kind === kind).map((p) => p.text))];
    return { other: words('other'), missing: words('missing'), hasNda: list.some((p) => p.codes && p.codes.includes(NDA)) };
  }

  return { toFont, toUnicode, segments, review, normalize, FAMILIES, NDA, LETTERS };
});
