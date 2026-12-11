import fs from 'fs';
import path from 'path';

function walk(dir) {
  let res = [];
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f);
    if (fs.statSync(p).isDirectory()) res = res.concat(walk(p));
    else if (/\.(js|jsx)$/.test(f)) res.push(p);
  }
  return res;
}

const files = walk('frontend/src');
const contents = files.map(f => ({ f, c: fs.readFileSync(f, 'utf8') }));
const unused = [];
for (const f of files) {
  const base = path.basename(f, path.extname(f));
  if (base === 'main' || base === 'App' || base === 'index') continue;
  const used = contents.some(o => o.f !== f && (
    o.c.includes('/' + base) ||
    o.c.includes("'" + base) ||
    o.c.includes('"' + base)
  ));
  if (!used) unused.push(f);
}
console.log('Potentially unused frontend files:', unused);
