# Fenly Serif

Seed's serif for display titles and reading text: a variable font (weight 200 to 900, roman and italic) built from [Fraunces](https://github.com/undercasetype/Fraunces), under the SIL Open Font License 1.1.

What changes from Fraunces:

- The optical size is fixed at 14, and Softness and Wonky at 0. The forms Fraunces swaps in there (its sober, small-size letters) are set into the outlines, so nothing swaps at run time.
- The s, and every accented s (š, ś, ş…), is Fraunces' own s at full Softness: round terminals instead of pointed serifs, with the same stroke and contrast as every other letter.
- Every weight is lighter: Regular (400) is Fraunces at 360, Bold (700) at 680; 200 and 900 stay.
- The x-height is 500 (Fraunces' is 482), and every letter has 14 units less room on each side (of 2000), so titles sit closer.
- Latin, Latin-1 and Latin Extended-A, punctuation and currency only, and renamed. The drawing is Fraunces'.

Build it (Python 3 with `fonttools[woff]`), from Fraunces' variable fonts in [google/fonts](https://github.com/google/fonts/tree/main/ofl/fraunces):

```
mkdir fraunces && cd fraunces
curl -LO "https://raw.githubusercontent.com/google/fonts/main/ofl/fraunces/Fraunces%5BSOFT,WONK,opsz,wght%5D.ttf"
curl -LO "https://raw.githubusercontent.com/google/fonts/main/ofl/fraunces/Fraunces-Italic%5BSOFT,WONK,opsz,wght%5D.ttf"
cd .. && python3 scripts/fenly-serif/build.py fraunces
cp FenlySerif-Variable.woff2 FenlySerif-Italic-Variable.woff2 packages/tokens/src/fonts/
cp FenlySerif*.woff2 FenlySerif*.ttf fonts/fenly-serif/
```

The build also leaves its static masters in `masters/` (200, 300, 400, 700 and 900, roman and italic). To redraw a detail by hand, open them in a font editor and make the same change in every master, with the same points in the same order, so the weights still interpolate; then build the variable font from them.

The license ships next to the fonts as `packages/tokens/src/fonts/FenlySerif-OFL.txt`. The files to download and install live in [`fonts/fenly-serif`](../../fonts/fenly-serif).
