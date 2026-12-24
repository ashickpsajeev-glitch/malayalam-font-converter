/* The page: reads what is typed, shows the result, and explains anything the person has to do themselves. */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const EXAMPLE = 'മലയാളം';
  const TRAY_LIMIT = 48;
  const state = { lang: 'en', family: 'fml', reverse: false, splitNda: false, font: null, fontName: '', drawable: false, file: null, result: '' };

  const saved = (() => { try { return JSON.parse(localStorage.getItem('malayalam-font-converter')) || {}; } catch (e) { return {}; } })();
  if (FontText.FAMILIES[saved.family]) state.family = saved.family;
  state.lang = STRINGS[saved.lang] ? saved.lang : (navigator.languages || []).some((l) => /^ml\b/i.test(l)) ? 'ml' : 'en';
  const remember = () => { try { localStorage.setItem('malayalam-font-converter', JSON.stringify({ family: state.family, lang: state.lang })); } catch (e) { /* private window */ } };

  const t = (key, values) => STRINGS[state.lang][key].replace(/\{(\w+)\}/g, (_, k) => (values || {})[k]);
  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const options = () => ({ family: state.family, splitNda: state.splitNda, font: state.font });

  function render() {
    const input = $('input').value;
    const text = state.reverse ? FontText.toUnicode(input, options()) : input;
    const pieces = FontText.segments(text, options());
    state.result = state.reverse ? text : pieces.map((p) => p.keys).join('');
    showOutput(pieces);
    showNotes(pieces, input);
    showPreview(pieces, text);
    showTray(text.trim() ? pieces : FontText.segments(EXAMPLE, options()), !text.trim());
    $('copy').disabled = $('save').disabled = !state.result.trim();
    $('clear').disabled = !input;
  }

  function showOutput(pieces) {
    const out = $('output');
    out.replaceChildren();
    out.lang = state.reverse ? 'ml' : 'zxx';
    if (state.reverse) { out.textContent = state.result; return; }
    let run = '';
    const flush = () => { if (run) out.append(run); run = ''; };
    for (const p of pieces) {
      if (p.kind === 'other' || p.kind === 'missing') { flush(); out.append(el('mark', p.kind, p.keys)); continue; }
      if (p.keys.includes('\u00AD')) { flush(); addKeys(out, p.keys); } else run += p.keys;
    }
    flush();
  }

  /** The soft hyphen is invisible in browsers, so it gets a box with its number (drawn by style.css, never copied). */
  function addKeys(node, keys) {
    keys.split(/(\u00AD)/).forEach((part) => { if (part) node.append(part === '\u00AD' ? el('span', 'hidden-key', part) : part); });
  }

  function showNotes(pieces, input) {
    const notes = $('notes');
    notes.replaceChildren();
    if (!input.trim()) return;
    if (state.reverse) { if (/[A-Za-z]{2}/.test(input)) notes.append(el('li', '', t('noteReverse'))); return; }
    const found = FontText.review(pieces);
    const list = (key, words, kind) => {
      const item = el('li', '', t(key) + ' ');
      words.slice(0, 12).forEach((w) => item.append(el('mark', kind, w), ' '));
      if (words.length > 12) item.append(t('trayMore', { n: words.length - 12 }));
      notes.append(item);
    };
    if (found.other.length) list('noteOther', found.other, 'other');
    if (found.missing.length) list('noteMissing', found.missing, 'missing');
    const ndaKey = state.font && state.font.nda ? state.font.nda : FontText.FAMILIES[state.family].nda;
    if (state.splitNda || (found.hasNda && ndaKey === FontText.NDA)) {
      const label = el('label'), box = el('input');
      box.type = 'checkbox';
      box.checked = state.splitNda;
      box.addEventListener('change', () => { state.splitNda = box.checked; render(); $('notes').querySelector('input')?.focus(); });
      label.append(box, ' ' + t('splitNda'));
      const item = el('li', '', t('noteNda') + ' ');
      item.append(label);
      notes.append(item);
    }
  }

  function showPreview(pieces, text) {
    $('previewSection').hidden = !state.drawable;
    if (!state.drawable) return;
    $('previewLabel').textContent = t('preview', { name: state.fontName });
    $('preview').textContent = FontFile.previewText(text.trim() ? pieces.slice(0, 600) : FontText.segments(EXAMPLE, options()));
  }

  function showTray(pieces, example) {
    const tray = $('tray');
    tray.replaceChildren();
    $('trayLabel').textContent = t(example ? 'trayExample' : 'tray');
    const shown = pieces.filter((p) => p.kind !== 'verbatim' && p.text.trim());
    for (const p of shown.slice(0, TRAY_LIMIT)) {
      const tile = el('li', 'sort ' + p.kind);
      const face = el('b', '', p.text);
      face.lang = 'ml';
      const keys = el('code');
      addKeys(keys, p.keys);
      const alt = Array.from(p.keys).filter((c) => c > '~' && c <= '\u00FF').map((c) => t('altCode', { code: '0' + c.charCodeAt(0) }));
      if (alt.length) tile.title = alt.join('  ');       // how to type it by hand on Windows
      tile.append(face, keys);
      tray.append(tile);
    }
    if (shown.length > TRAY_LIMIT) tray.append(el('li', 'more', t('trayMore', { n: shown.length - TRAY_LIMIT })));
  }

  function showLabels() {
    document.documentElement.lang = state.lang;
    document.querySelectorAll('[data-t]').forEach((node) => { node.textContent = t(node.dataset.t); });
    document.querySelectorAll('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.lang === state.lang));
    document.querySelectorAll('[data-family]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.family === state.family));
    $('inputLabel').textContent = t(state.reverse ? 'fontIn' : 'unicodeIn');
    $('outputLabel').textContent = t(state.reverse ? 'unicodeOut' : 'fontOut');
    $('input').placeholder = t(state.reverse ? 'fontHint' : 'unicodeHint');
    $('input').lang = state.reverse ? 'zxx' : 'ml';
    $('swapLabel').textContent = t(state.reverse ? 'toFont' : 'toUnicode');
    $('copy').textContent = t('copy');
    $('openFont').textContent = t(state.font ? 'closeFont' : 'openFont');
    if (state.status) $('fontStatus').textContent = state.status.map(([key, values]) => t(key, values)).join(' ');
  }

  function update() { showLabels(); render(); }

  // ----- the person's own font -----

  function dropFont() {
    state.font = null; state.drawable = false; state.status = null;
    $('fontStatus').textContent = '';
  }

  async function useFont(file) {
    dropFont();
    const name = file.name.replace(/\.(ttf|otf)$/i, '');
    try {
      const font = FontFile.readFont(await file.arrayBuffer());
      if (font.kind !== 'legacy') {
        state.status = [[font.kind === 'unicode' ? 'fontUnicode' : 'fontEnglish', { name }]];
      } else {
        state.font = font;
        state.fontName = name;
        if (font.family) state.family = font.family;
        state.status = [['fontReady', { name }]];
        state.drawable = await loadPreview(font);
        if (!state.drawable) state.status.push(['fontNoPreview', {}]);
      }
    } catch (e) {
      state.status = [['fontFailed', { name: file.name }]];
    }
    update();
  }

  let previewFace = null;
  async function loadPreview(font) {
    try {
      const face = await new FontFace('Preview', font.preview()).load();
      if (previewFace) document.fonts.delete(previewFace);
      document.fonts.add(face);
      previewFace = face;
      return true;
    } catch (e) { return false; }
  }

  // ----- text and subtitle files -----

  async function openText(file) {
    const data = new Uint8Array(await file.arrayBuffer());
    const encoding = data[0] === 0xFF && data[1] === 0xFE ? 'utf-16le' : data[0] === 0xFE && data[1] === 0xFF ? 'utf-16be' : 'utf-8';
    $('input').value = new TextDecoder(encoding).decode(data);
    state.file = file.name;
    render();
  }

  function saveText() {
    const [, base, ext] = /^(.*?)(\.[^.]*)?$/.exec(state.file || 'malayalam.txt');
    const link = el('a');
    link.download = base + (state.reverse ? '-unicode' : '-' + state.family) + (ext || '.txt');
    link.href = URL.createObjectURL(new Blob(['\uFEFF' + state.result], { type: 'text/plain;charset=utf-8' }));
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  function openAny(file) {
    if (!file) return;
    if (/\.(ttf|otf)$/i.test(file.name)) useFont(file); else openText(file);
  }

  async function copy() {
    let ok = true;
    try { await navigator.clipboard.writeText(state.result); } catch (e) {
      const box = el('textarea');
      box.value = state.result;
      document.body.append(box);
      box.select();
      ok = document.execCommand('copy');
      box.remove();
    }
    $('copy').textContent = t(ok ? 'copied' : 'copyFailed');
    clearTimeout(copy.timer);
    copy.timer = setTimeout(() => { $('copy').textContent = t('copy'); }, 1800);
  }

  // ----- wiring -----

  for (const [key, family] of Object.entries(FontText.FAMILIES)) {
    const button = el('button', '', family.label);
    button.type = 'button';
    button.dataset.family = key;
    button.addEventListener('click', () => { if (state.font && state.font.family !== key) dropFont(); state.family = key; remember(); update(); });
    $('families').append(button);
  }
  document.querySelectorAll('[data-lang]').forEach((b) => b.addEventListener('click', () => { state.lang = b.dataset.lang; remember(); update(); }));
  $('input').addEventListener('input', render);
  $('clear').addEventListener('click', () => { $('input').value = ''; state.file = null; render(); $('input').focus(); });
  $('swap').addEventListener('click', () => { const next = state.result; state.reverse = !state.reverse; $('input').value = next; update(); });
  $('copy').addEventListener('click', copy);
  $('save').addEventListener('click', saveText);
  $('openFile').addEventListener('click', () => $('fileInput').click());
  $('openFont').addEventListener('click', () => { if (state.font) { dropFont(); update(); } else $('fontInput').click(); });
  for (const id of ['fileInput', 'fontInput']) $(id).addEventListener('change', (e) => { openAny(e.target.files[0]); e.target.value = ''; });
  document.addEventListener('dragover', (e) => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); document.body.classList.add('dropping'); } });
  document.addEventListener('dragleave', (e) => { if (!e.relatedTarget) document.body.classList.remove('dropping'); });
  document.addEventListener('drop', (e) => { document.body.classList.remove('dropping'); if (e.dataTransfer.files.length) { e.preventDefault(); openAny(e.dataTransfer.files[0]); } });

  update();
})();
