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
