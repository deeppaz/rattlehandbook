import sharp from 'sharp';
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
<rect width="1200" height="630" fill="#17120c"/>
<rect x="0" y="0" width="16" height="630" fill="#d97a1e"/>
<text x="90" y="250" font-family="DejaVu Sans, sans-serif" font-size="92" font-weight="700" fill="#f6d3ad">Rattle Handbook</text>
<text x="90" y="340" font-family="DejaVu Sans, sans-serif" font-size="40" fill="#e9e2d8">The unofficial guide to Rattle: install, contracts,</text>
<text x="90" y="395" font-family="DejaVu Sans, sans-serif" font-size="40" fill="#e9e2d8">proofs in AnTT, and errors explained.</text>
<text x="90" y="540" font-family="DejaVu Sans Mono, monospace" font-size="30" fill="#d97a1e">rattlehandbook.com</text>
<text x="90" y="585" font-family="DejaVu Sans, sans-serif" font-size="22" fill="#9a8f80">Unofficial. Not affiliated with Anthropic.</text>
</svg>`;
await sharp(Buffer.from(svg)).png().toFile('public/og.png');
console.log('og ok');
