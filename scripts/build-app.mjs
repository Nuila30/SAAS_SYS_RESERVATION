import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

const target = process.env.APP_TARGET === 'admin' ? 'admin' : 'hotel';
const workspace = target === 'admin' ? '@saas/admin-web' : '@saas/hotel-web';
const source = resolve(`apps/${target}-web/dist`);
const destination = resolve('dist');

execFileSync('npm', ['run', 'build', '--workspace', workspace], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
});

if (!existsSync(source)) throw new Error(`No se encontró el build en ${source}`);
rmSync(destination, { recursive: true, force: true });
mkdirSync(destination, { recursive: true });
cpSync(source, destination, { recursive: true });
console.log(`Build ${target} copiado a ${destination}`);
