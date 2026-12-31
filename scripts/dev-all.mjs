#!/usr/bin/env node
/**
 * Start the FastAPI backend (backend/.venv) and the Vite frontend together.
 *
 * Usage (from repository root):
 *   npm run dev:all
 *   npm run dev
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(scriptDir, '..');
const backendDir = path.join(rootDir, 'backend');
const frontendDir = path.join(rootDir, 'frontend');

const isWindows = process.platform === 'win32';
const venvPython = isWindows
  ? path.join(backendDir, '.venv', 'Scripts', 'python.exe')
  : path.join(backendDir, '.venv', 'bin', 'python');
const npmCommand = isWindows ? 'npm.cmd' : 'npm';

if (!existsSync(venvPython)) {
  console.error(
    `[dev:all] Python venv not found at ${venvPython}.\n` +
      'Create it and install backend requirements first:\n' +
      '  python3 -m venv backend/.venv\n' +
      '  backend/.venv/bin/python -m pip install -r backend/requirements.txt',
  );
  process.exit(1);
}

const children = new Map();
let shuttingDown = false;

function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  process.exitCode = exitCode;

  for (const child of children.values()) {
    if (child.exitCode === null && child.signalCode === null) {
      child.kill('SIGTERM');
    }
  }

  // Force-kill anything that does not exit gracefully.
  const forceTimer = setTimeout(() => {
    for (const child of children.values()) {
      if (child.exitCode === null && child.signalCode === null) {
        child.kill('SIGKILL');
      }
    }
    process.exit(exitCode);
  }, 2000);
  forceTimer.unref();
}

function startChild(name, command, args, cwd) {
  console.log(`[dev:all] Starting ${name}: ${command} ${args.join(' ')}`);
  const child = spawn(command, args, {
    cwd,
    env: process.env,
    stdio: 'inherit',
  });
  children.set(name, child);

  child.on('error', (error) => {
    console.error(`[dev:all] ${name} failed to start: ${error.message}`);
    shutdown(1);
  });

  child.on('exit', (code, signal) => {
    if (shuttingDown) return;
    console.log(
      `[dev:all] ${name} exited (${code !== null ? `code ${code}` : `signal ${signal}`}). Stopping other process...`,
    );
    shutdown(code ?? 1);
  });

  return child;
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

startChild(
  'backend',
  venvPython,
  [
    '-m',
    'uvicorn',
    'main:app',
    '--app-dir',
    backendDir,
    '--host',
    '127.0.0.1',
    '--port',
    '8000',
    '--reload',
  ],
  rootDir,
);

startChild('frontend', npmCommand, ['run', 'dev'], frontendDir);
