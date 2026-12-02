import { cp, mkdir, readFile, readdir } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const { version } = JSON.parse(await readFile(new URL('package.json', root), 'utf8'));
const source = new URL('src/', root);
const destination = new URL('versions/' + version + '/', root);
await mkdir(destination, { recursive: true });
for (const file of (await readdir(source)).filter(file => file.endsWith('.js'))) {
  await cp(new URL(file, source), new URL(file, destination));
}
