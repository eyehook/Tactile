import { cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const source = new URL('src/', root);
const destination = new URL('versions/current/', root);
await mkdir(destination, { recursive: true });
for (const file of (await readdir(source)).filter(file => file.endsWith('.js'))) {
  await cp(new URL(file, source), new URL(file, destination));
}
const { version } = JSON.parse(await readFile(new URL('package.json', root), 'utf8'));
const home = new URL('index.html', root);
const html = await readFile(home, 'utf8');
await writeFile(home, html.replace(/(<p id="tactile-version">)Version [^<]+/, `$1Version ${version}`));
