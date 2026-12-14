import { renderCharacterSheets, CELL, FRAMES, FRAMES_PER_DIR, HAIR_STYLES } from './models/character.mjs';
import fs from 'node:fs';
const out = new URL('../../public/assets/characters/', import.meta.url).pathname;
const t0 = Date.now();
const sheets = renderCharacterSheets();
for (const [k, s] of Object.entries(sheets)) s.img.save(out + `char_${k}.png`);
fs.writeFileSync(out + 'characters.json', JSON.stringify({ cell: CELL, frames: FRAMES, framesPerDir: FRAMES_PER_DIR, hairStyles: HAIR_STYLES, layers: Object.keys(sheets) }, null, 2));
console.log('personagens gerados em', Date.now() - t0, 'ms');
