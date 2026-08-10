import { spawn } from 'node:child_process';

const target = process.env.APP_TARGET === 'admin' ? 'admin' : 'hotel';
const workspace = target === 'admin' ? '@saas/admin-web' : '@saas/hotel-web';
const child = spawn('npm', ['run', 'dev', '--workspace', workspace], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
});

child.on('exit', (code) => process.exit(code ?? 0));
