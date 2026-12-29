// Regenerates the PNG icons from public/icons/icon.svg. Needs sharp: npx --package=sharp node scripts/make-icons.mjs
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
const sharp = createRequire(process.env.SHARP_FROM ?? import.meta.url)('sharp');
const dir = new URL('../public/icons/', import.meta.url).pathname;
const svg = await readFile(`${dir}icon.svg`, 'utf8');
const square = svg.replace(' rx="96"', '');
const inset = square.replace('viewBox="0 0 512 512"', 'viewBox="-60 -60 632 632"').replace('<rect width="512" height="512"', '<rect x="-60" y="-60" width="632" height="632"');
const make = (source, size, name) => sharp(Buffer.from(source), { density: 300 }).resize(size, size).png().toFile(dir + name);
await Promise.all([make(svg, 192, 'icon-192.png'), make(svg, 512, 'icon-512.png'), make(inset, 512, 'maskable-512.png'), make(square, 180, 'apple-touch-icon.png')]);
