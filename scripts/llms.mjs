import fs from 'node:fs';
import path from 'node:path';
const root = 'src/content/docs';
const site = 'https://rattlehandbook.com';
const order = ['guides/what-is-rattle','guides/install','guides/first-program','guides/contracts','guides/antt-basics','reference/errors','reference/cheatsheet','faq'];
const pages = order.map((slug) => {
  const raw = fs.readFileSync(path.join(root, slug + '.md'), 'utf8');
  const fm = raw.match(/^---\n([\s\S]*?)\n---\n/);
  const get = (k) => (fm[1].match(new RegExp('^' + k + ': "?(.*?)"?$', 'm')) || [])[1];
  return { slug, title: get('title'), description: get('description'), body: raw.slice(fm[0].length).trim() };
});
const head = `# Rattle Handbook\n\n> Independent community guide to Rattle, Anthropic's Rust-like, dependently typed language whose compiler proves programs meet their contracts down to the x86-64 executable. Not affiliated with Anthropic. Facts checked against github.com/anthropics/rattle on 2026-12-19.\n\n`;
let idx = head + '## Docs\n\n' + pages.map(p => `- [${p.title}](${site}/${p.slug}/): ${p.description}`).join('\n') + `\n\n## Optional\n\n- [Full text of all pages](${site}/llms-full.txt)\n- [Handbook source](https://github.com/deeppaz/rattlehandbook)\n- [Rattle repository](https://github.com/anthropics/rattle)\n`;
fs.writeFileSync('public/llms.txt', idx);
let full = head + pages.map(p => `# ${p.title}\n\nURL: ${site}/${p.slug}/\n\n${p.body}\n`).join('\n---\n\n');
fs.writeFileSync('public/llms-full.txt', full);
console.log('llms ok', idx.length, full.length);
