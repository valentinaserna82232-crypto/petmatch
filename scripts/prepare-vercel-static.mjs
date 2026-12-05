import { cp, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const source = resolve('api/uploads');
const destination = resolve('app/www/api/uploads');

await mkdir(dirname(destination), { recursive: true });
await cp(source, destination, { recursive: true, force: true });

console.log(`Copied legacy uploads to ${destination}`);
