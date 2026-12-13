import fs from 'fs';
import { createRequire } from 'module';
const require = createRequire('C:/Users/killi/AppData/Local/Temp/claude/s/615819695683/scratchpad/render/');
const { Resvg } = require('@resvg/resvg-js');
import { construirePersonnage, construireChien, POLICE, ENNEMIS, CIVILS } from './personnages.mjs';
import { triangles, svgDe, poser } from './rendu.mjs';
const OUT = process.argv[2]; const quels = (process.argv[3] || 'chef').split(',');
const anims = (process.argv[4] || 'repos:0,marche:.25,viser:0,tir:.05,course:.2,aterre:1').split(',').map(x => x.split(':'));
const az = +(process.argv[5] || 35), el = +(process.argv[6] || 20);
const C = 180; let svg = '', row = 0;
for (const id of quels) {
  const spec = [...POLICE, ...ENNEMIS, ...CIVILS].find(s => s.id === id);
  anims.forEach(([nom, t], col) => {
    const { objet, clips } = id === 'chien_k9' ? construireChien() : construirePersonnage(spec);
    poser(objet, clips, nom, +t);
    svg += `<text x="${col * C + 6}" y="${row * C + 14}" font-size="12" font-family="Arial">${id} ${nom}</text>` + svgDe(triangles(objet, { az, el }), col * C + C / 2, row * C + C - 25, 80);
  });
  row++;
}
const W = anims.length * C, H = row * C;
const png = new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%" fill="#dfe3e8"/>${svg}</svg>`, { font: { loadSystemFonts: true } }).render().asPng();
fs.writeFileSync(OUT, png); console.log('ok', W, H);
