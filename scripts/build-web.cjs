const fs = require('node:fs');
const path = require('node:path');
const raw = process.env.PUBLIC_API_ORIGIN || '';
const origin = new URL(raw);
if (origin.protocol !== 'https:' || origin.origin !== raw.replace(/\/$/, '')) {
  throw Error('Set PUBLIC_API_ORIGIN to the HTTPS backend origin without a path.');
}
const out = path.join(__dirname, '../dist');
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(path.join(__dirname, '../frontend'), out, {recursive:true});
fs.copyFileSync(path.join(path.dirname(require.resolve('chart.js')), 'chart.umd.js'), path.join(out,'vendor/chart.js'));
fs.writeFileSync(path.join(out,'config.js'), 'globalThis.HE_API_ORIGIN = ' + JSON.stringify(origin.origin) + ';\n');
for (const page of fs.readdirSync(out).filter(name => name.endsWith('.html'))) {
  const file = path.join(out,page);
  const html = fs.readFileSync(file,'utf8');
  if(!/<head>/i.test(html)) throw Error('Missing head in '+page);
  fs.writeFileSync(file,html.replace(/<head>/i,'<head>\n    <script src="/config.js"></script>'));
}

// Resolve language and font metrics before the first paint on every route.
const localePath = path.join(out, 'i18n.js');
const catalog = fs.readFileSync(path.join(out, 'translations.txt'), 'utf8');
fs.writeFileSync(localePath, fs.readFileSync(localePath, 'utf8')
  .replace('const bundledCatalog = null;', () => 'const bundledCatalog = ' + JSON.stringify(catalog) + ';'));
const font = fs.readFileSync(path.join(out, 'assets/jakarta.woff2')).toString('base64');
const cssPath = path.join(out, 'style.css');
fs.writeFileSync(cssPath, fs.readFileSync(cssPath, 'utf8')
  .replace('assets/jakarta.woff2', 'data:font/woff2;base64,' + font));
