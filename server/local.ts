import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { lstat, mkdir, unlink } from 'node:fs/promises';
import { createConnection } from 'node:net';
import { resolve } from 'node:path';

if (existsSync('.env')) process.loadEnvFile('.env');

const dataDirectory = resolve('.local');
await mkdir(dataDirectory, { recursive: true, mode: 0o700 });
const socketPath = resolve(dataDirectory, '.s.PGSQL.5432');

async function clearStaleSocket() {
  const previous = await lstat(socketPath).catch(error => {
    if (error.code !== 'ENOENT') throw error;
  });
  if (!previous) return;
  if (!previous.isSocket()) throw Error('The local database socket path is occupied by another file.');
  const connection = createConnection(socketPath);
  try {
    await once(connection, 'connect');
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === 'ENOENT') return;
    if (code !== 'ECONNREFUSED') throw error;
    const current = await lstat(socketPath).catch(error => {
      if (error.code !== 'ENOENT') throw error;
    });
    if (current?.isSocket() && current.dev === previous.dev && current.ino === previous.ino) {
      await unlink(socketPath).catch(error => {
        if (error.code !== 'ENOENT') throw error;
      });
    }
    return;
  } finally {
    connection.destroy();
  }
  throw Error('ClearPrep’s local database is already running. Use the existing app or stop its terminal process before restarting.');
}

try {
  await clearStaleSocket();
} catch (error) {
  console.error((error as Error).message);
  process.exit(1);
}

const sql = new PGlite(resolve(dataDirectory, 'clearprep'));
const socket = new PGLiteSocketServer({ db: sql, path: socketPath, maxConnections: 20 });
const env = { ...process.env, CLEARPREP_LOCAL: '1', DATABASE_URL: 'postgresql://postgres@/postgres?host=' + encodeURIComponent(dataDirectory) };
let child: ReturnType<typeof spawn> | undefined;
let stopping = false;
const stop = () => {
  stopping = true;
  child?.kill('SIGTERM');
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);

async function run(...args: string[]) {
  if (stopping) return;
  child = spawn(process.execPath, args, { env, stdio: 'inherit' });
  const [code, signal] = await once(child, 'exit');
  child = undefined;
  if (code !== 0 && !signal) throw Error('ClearPrep command failed: ' + args.join(' '));
}

let listening = false;
try {
  await sql.waitReady;
  await socket.start();
  listening = true;
  await run('--import', 'tsx', 'server/setup.ts', 'migrate');
  await run('--import', 'tsx', 'server/setup.ts', 'seed', '--guest-without-password');
  const dev = process.argv.includes('--dev'); // API only, for Vite on :5173
  if (!dev && !existsSync('dist/index.html')) {
    await run('node_modules/typescript/bin/tsc');
    await run('node_modules/vite/bin/vite.js', 'build');
  }
  await run('--import', 'tsx', 'server/index.ts', ...(dev ? [] : ['--production']));
} finally {
  if (listening) await socket.stop();
  await sql.close();
}
