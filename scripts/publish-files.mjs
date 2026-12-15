import { mkdir, copyFile, rm } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';

// Preserve public bookmarks without publishing superseded document content.
export const documents = new Map([
  ['Academic CV 2026-11-05', ['Academic CV', 'Adjunct Faculty CV', 'Adjunct Resume',
    'Adjunct Faculty CV 2026-10-03', 'Adjunct Faculty CV 2026-10', 'Adjunct Faculty CV 2026-11-05']],
  ['Chief AI Officer Executive Resume 2026-10-03', ['Chief AI Officer Executive Resume',
    'Chief AI Officer Executive Resume 2026-10', 'Executive Resume']],
  ['Gaming Resume 2026-10-03', ['Gaming Resume']],
  ['Research CV 2026-10', ['Research CV', 'Researcher']],
]);
export const pdfPath = name => `resume/Jeremy Pretty ${name}.pdf`;

const assets = [
  'site.css', 'academia.css', 'site.js', 'assets/fonts/manrope-latin.woff2', 'assets/fonts/OFL.txt',
  'images/caruso-program.webp', 'images/portrait.webp', 'images/headshot.png', 'images/jpretty01.jpg',
  'images/pc-gameplay.webp', 'images/crawler-gameplay.png', 'images/valerithar-gameplay.png',
];

/** @param {string} root @param {string[]} generated */
export async function stageSite(root, generated) {
  const output = resolve(root, 'dist');
  await rm(output, { recursive: true, force: true });
  async function copy(path, destination = path) {
    const target = resolve(output, destination);
    await mkdir(dirname(target), { recursive: true });
    await copyFile(resolve(root, path), target);
  }
  for (const path of [...generated, ...assets]) await copy(path);
  for (const [name, aliases] of documents) {
    for (const destination of [name, ...aliases]) await copy(pdfPath(name), pdfPath(destination));
  }
}
