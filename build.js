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

const inl = f => '<script>' + fs.readFileSync(f, 'utf8').replace(/<\/script/gi, '<\\/script').replace(/\/\/# sourceMappingURL=.*$/mg, '') + '</script>';
const lib = ['node_modules/exceljs/dist/exceljs.min.js','node_modules/jspdf/dist/jspdf.umd.min.js','node_modules/jspdf-autotable/dist/jspdf.plugin.autotable.min.js'].map(inl).join('\n');
const CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline' https://fonts.googleapis.com; img-src data: blob:; font-src https://fonts.gstatic.com; connect-src 'none'; form-action 'none'; base-uri 'none'; frame-src 'none'; object-src 'none'; worker-src 'none'";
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
${FONTS}
<style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0}img{max-width:100%}[hidden]{display:none!important}</style>
</head><body>
${body}
</body></html>`;
fs.mkdirSync('dist/site', { recursive: true });
fs.writeFileSync('dist/site/index.html', offline);
console.log('index.html', (artifact.length / 1024).toFixed(0) + ' KB; site', (offline.length / 1024).toFixed(0) + ' KB');
