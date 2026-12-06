// Builds two outputs from src/virasat.src.html:
//  dist/index.html       -> page body for the Claude artifact preview (libraries from cdnjs)
//  dist/site/index.html  -> the deployable page: libraries inlined, strict CSP that blocks all outgoing requests
const fs = require('fs');
// Help screenshots in help/ are inlined as data: URIs (img-src allows data:), so the page stays one file.
// In the source, write @HELPIMG:file.webp@ where the image URL goes.
const src = fs.readFileSync('src/virasat.src.html', 'utf8')
  .replace(/@HELPIMG:([\w.-]+)@/g, (_, f) => `data:image/webp;base64,${fs.readFileSync('help/' + f).toString('base64')}`);
fs.mkdirSync('dist', { recursive: true });

const FONTS = '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>' +
  '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@400;500;600;650;700&family=IBM+Plex+Mono:wght@400;600&family=Young+Serif&display=swap">';
const CDN = ['exceljs/4.4.0/exceljs.min.js','jspdf/2.5.1/jspdf.umd.min.js','jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js'].map(x => `<script src="https://cdnjs.cloudflare.com/ajax/libs/${x}"></script>`).join('');

const artifact = src.replace('<!--@HEAD-->', FONTS).replace('<!--@LIBS-->', CDN);
fs.writeFileSync('dist/index.html', artifact);

// Favicons are inlined as data: URIs (already allowed by img-src), so the page stays one file
// and the browser makes no extra requests. Sources and full-size logos live in brand/.
const dataUri = (f, type) => `data:${type};base64,${fs.readFileSync(f).toString('base64')}`;
const ICONS = [
  `<link rel="icon" type="image/svg+xml" href="${dataUri('brand/favicon.svg', 'image/svg+xml')}">`,
  `<link rel="icon" type="image/png" sizes="32x32" href="${dataUri('brand/favicon-32.png', 'image/png')}">`,
  `<link rel="apple-touch-icon" href="${dataUri('brand/apple-touch-icon.png', 'image/png')}">`,
  '<meta name="theme-color" content="#F3F6F5" media="(prefers-color-scheme: light)">',
  '<meta name="theme-color" content="#0E1719" media="(prefers-color-scheme: dark)">',
].join('\n');

// The deployable page carries its fonts inside it (latin set as data: URIs), so opening it makes no
// request to Google Fonts and the Network tab stays empty. Files come from the pinned @fontsource packages.
// Hanken Grotesk and Young Serif have no rupee sign (it falls back to a system font, as it did with Google);
// IBM Plex Mono has it in its latin-ext file, which the amount hints use, so that file is included too.
const LATIN = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';
const LATIN_EXT = 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF';
const face = (family, weight, file, range, fmt = 'woff2') =>
  `@font-face{font-family:'${family}';font-style:normal;font-weight:${weight};font-display:swap;src:url(${dataUri('node_modules/' + file, 'font/woff2')}) format('${fmt}');unicode-range:${range}}`;
const INLINE_FONTS = '<style>' + [
  face('Hanken Grotesk', '100 900', '@fontsource-variable/hanken-grotesk/files/hanken-grotesk-latin-wght-normal.woff2', LATIN, 'woff2-variations'),
  face('Young Serif', 400, '@fontsource/young-serif/files/young-serif-latin-400-normal.woff2', LATIN),
  ...[400, 600].flatMap(w => [
    face('IBM Plex Mono', w, `@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-${w}-normal.woff2`, LATIN),
    face('IBM Plex Mono', w, `@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-ext-${w}-normal.woff2`, LATIN_EXT),
  ]),
].join('') + '</style>';

const inl = f => '<script>' + fs.readFileSync(f, 'utf8').replace(/<\/script/gi, '<\\/script').replace(/\/\/# sourceMappingURL=.*$/mg, '') + '</script>';
const lib = ['node_modules/exceljs/dist/exceljs.min.js','node_modules/jspdf/dist/jspdf.umd.min.js','node_modules/jspdf-autotable/dist/jspdf.plugin.autotable.min.js'].map(inl).join('\n');
const CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'; frame-src 'none'; object-src 'none'; worker-src 'none'";
const body = src
  .replace('<title>Virasat</title>', '')
  .replace('<!--@HEAD-->', '')
  .replace('<!--@LIBS-->', () => lib)
  .replace('/*@OFFLINE*/false', 'true');
const offline = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<meta name="referrer" content="no-referrer">
<title>Virasat</title>
${ICONS}
${INLINE_FONTS}
<style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0}img{max-width:100%}[hidden]{display:none!important}</style>
</head><body>
${body}
</body></html>`;
fs.mkdirSync('dist/site', { recursive: true });
fs.writeFileSync('dist/site/index.html', offline);
console.log('index.html', (artifact.length / 1024).toFixed(0) + ' KB; site', (offline.length / 1024).toFixed(0) + ' KB');
