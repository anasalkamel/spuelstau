// Builds release/SpuelStau.html: one file, no outside requests, script allowed only by its hash.
import fs from 'fs';
import crypto from 'crypto';
const r = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const strip = s => s.replace(/^import .*$/gm, '').replace(/^export /gm, '');
const js = '\n' + ['core.js', 'app.js'].map(f => strip(r(f))).join('\n');
if (/<\/script/i.test(js)) throw new Error('script end inside the code');
new Function(js); // stops the build on a syntax error or a name used in both files
const hash = `'sha256-${crypto.createHash('sha256').update(js).digest('base64')}'`;
const once = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('not exactly once: ' + a); return s.replace(a, () => b); };
let h = r('index.html');
h = once(h, "script-src 'self'", 'script-src ' + hash);
h = once(h, "style-src 'self' 'unsafe-inline'", "style-src 'unsafe-inline'");
h = once(h, '<link rel="stylesheet" href="style.css">', `<style>${r('style.css')}</style>`);
h = once(h, '<script type="module" src="app.js"></script>', `<script type="module">${js}</script>`);
fs.mkdirSync(new URL('release/', import.meta.url), { recursive: true });
fs.writeFileSync(new URL('release/SpuelStau.html', import.meta.url), h);
console.log(Buffer.byteLength(h), 'bytes', crypto.createHash('sha256').update(h).digest('hex'));
