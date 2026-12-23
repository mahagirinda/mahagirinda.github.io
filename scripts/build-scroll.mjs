import { mkdir, readFile, writeFile } from 'node:fs/promises';

// GitHub Pages serves dist directly. Keep the library and its license together.
const source = new URL('../node_modules/lenis/', import.meta.url);
const [license, script] = await Promise.all([
    readFile(new URL('LICENSE', source), 'utf8'),
    readFile(new URL('dist/lenis.min.js', source), 'utf8')
]);
const code = script.replace(/\/\/# sourceMappingURL=.*$/, '').trimEnd();
await mkdir('dist', { recursive: true });
await writeFile('dist/lenis.min.js', `/*! Lenis\n${license.trim()}\n*/\n${code}\n`);
