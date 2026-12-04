import {readdirSync,readFileSync} from 'node:fs';
/** Exercise packs shipped as JSON files in content/ (same format as the admin Import JSON screen). */
export function loadPacks(): unknown[] {
  const dir = new URL('../content/', import.meta.url);
  return readdirSync(dir).filter(name => name.endsWith('.json')).sort()
    .flatMap(name => JSON.parse(readFileSync(new URL(name, dir), 'utf8')));
}
