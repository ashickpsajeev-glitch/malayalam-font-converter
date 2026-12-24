# Malayalam Font Converter

Turn normal (Unicode) Malayalam into text that older Malayalam fonts can show: **FML, ML-TT, ML-KV, Scribe** and **Apple Cards**. It also turns text typed for those fonts back into Unicode.

**[Open the converter](https://ashickpsajeev-glitch.github.io/malayalam-font-converter/)**

![The converter: Malayalam text on the left, the text to paste on the right, and the keys for each letter below](docs/screenshot.png)

Many Malayalam display fonts used in posters and videos do not follow Unicode. They draw Malayalam on ordinary keys: `A` is അ, `I` is ക and `¡` is ക്ക. Normal Malayalam text does not work in them until it is re-spelled, which is what this tool does.

## What it does

- **Both directions**: Unicode to font text, and old font text to Unicode.
- **Subtitles**: open an `.srt` file and only the words change. Timings and tags stay the same.
- **Your own font**: open a `.ttf` or `.otf` to see your text in it and find letters it does not have. The converter then follows that font.
- **English words**: these fonts have no English letters, so English words are marked. Give those words an English font in your app.
- **Keys for each letter**: see which keys make every letter. Point at one for its Windows Alt codes.
- Malayalam and English interface, on computers and phones.
- Everything runs in your browser. Your text and fonts are never uploaded.

## Use it

[Open the converter](https://ashickpsajeev-glitch.github.io/malayalam-font-converter/) and start typing. There is nothing to install.

To use it without internet, download this project (**Code**, then **Download ZIP**), unzip it and open `index.html`.

## How the font families differ

The families share one layout for letters but not for everything else. These are counts from 555 font files.

| Family | Fonts checked | Best key for ണ്ട | Visible hyphen | The `$` key usually draws |
|---|---|---|---|---|
| FML | 189 | `ï` (189 fonts) | `þ` (187) | × |
| ML-TT | 87 | only the hidden character, code 173 (87) | `þ` (87) | × |
| ML-KV | 86 | `@` (80) | `þ` (80) | • |
| Scribe | 141 | `>` (139) | `-` (141) | ₹ |
| Apple Cards | 52 | `@` (51) | `þ` (51) | • |

Two things cause most of the trouble:

- **ണ്ട goes missing.** Its usual code, 173, is the Unicode soft hyphen, and some apps hide it. The converter uses the family's second ണ്ട where there is one. For ML-TT it can write ണ്‌ട instead.
- **Hyphens go missing.** The `-` key is blank in every family except Scribe. The converter uses the key that draws a hyphen.

## Known limits

- When old text is turned into Unicode, English words cannot be told apart from Malayalam and come out as Malayalam letters.
- Conjuncts that a font does not have are written with a visible chandrakkala, for example സ്‌മ for സ്മ.
- Pasting into design and video apps such as Photoshop, Premiere Pro and CapCut has not been tested yet. Please open an issue to say what worked in yours and what did not.

## Use it in your own code

```js
const { toFont, toUnicode } = require('./js/converter.js');

toFont('മലയാളം', { family: 'fml' });     // 'aebmfw'
toUnicode('aebmfw', { family: 'fml' });  // 'മലയാളം'
```

Families: `fml`, `mltt`, `mlkv`, `scribe`, `apple`.

## Work on it

There are no dependencies and no build step. Run the tests with Node 18 or newer:

```
npm test
```

| File | What is in it |
|---|---|
| `js/converter.js` | The letter table and both conversions |
| `js/font.js` | Reads a font file: its letters, its key for ണ്ട, and the preview |
| `js/app.js`, `js/strings.js` | The page, and its text in both languages |

**Found a wrong letter?** Open an issue with the font's name, the word, and what you saw. Please do not attach font files.

## മലയാളത്തിൽ

FML, ML-TT, ML-KV, Scribe, Apple Cards ഫോണ്ടുകളിൽ സാധാരണ മലയാളം (Unicode) നേരിട്ട് ഉപയോഗിക്കാൻ പറ്റില്ല. ഈ ടൂൾ ടെക്സ്റ്റ് ആ ഫോണ്ടുകൾക്ക് ചേരുന്ന രൂപത്തിലാക്കി തരും, പഴയ ടെക്സ്റ്റ് തിരിച്ച് Unicode ആക്കുകയും ചെയ്യും. [ഇവിടെ തുറന്ന്](https://ashickpsajeev-glitch.github.io/malayalam-font-converter/) നേരിട്ട് ഉപയോഗിക്കാം, ഒന്നും ഇൻസ്റ്റാൾ ചെയ്യേണ്ട. ഇന്റർനെറ്റ് ഇല്ലാതെ ഉപയോഗിക്കാൻ ഡൗൺലോഡ് ചെയ്ത് `index.html` തുറക്കുക. നിങ്ങളുടെ ടെക്സ്റ്റും ഫോണ്ടും എവിടേക്കും അപ്‌ലോഡ് ചെയ്യുന്നില്ല.

## License

[MIT](LICENSE). No fonts are included: they belong to their makers.
