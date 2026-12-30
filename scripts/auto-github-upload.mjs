import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const statusFile = '/home/user/github-auto-upload-status.json';
const sshCommand = 'ssh -i /home/user/.ssh/id_ed25519_github -o IdentitiesOnly=yes -o BatchMode=yes';
const allowedDirectories = ['src', 'public', 'scripts', 'supabase'];
const allowedRootFiles = [
  'README.md', '.gitignore', '.env.example', 'package.json', 'package-lock.json',
  'bun.lock', 'tsconfig.json', 'vite.config.ts', 'index.html', 'server.ts',
  'supabaseEvidenceServer.ts', 'eslint.config.mjs', 'metadata.json',
];
const skippedDirectories = new Set([
  '.git', 'node_modules', 'dist', 'data', '__pycache__', '.cache', '.arena',
  '.next', '.vite', 'coverage', 'out', 'target',
]);
const skippedFiles = new Set(['.env', '.netrc', '.git-credentials']);

function relative(file) {
  return path.relative(root, file).split(path.sep).join('/');
}

function isSensitiveFile(file) {
  const base = path.posix.basename(file.split(path.sep).join('/'));
  return (
    skippedFiles.has(base) ||
    (base.startsWith('.env.') && base !== '.env.example') ||
    base.endsWith('.pem') ||
    base.endsWith('.key') ||
    base.endsWith('.p12') ||
    base.endsWith('.pfx') ||
    base.startsWith('id_rsa') ||
    base.startsWith('id_ed25519')
  );
}

function isAllowed(file) {
  const normalized = file.split(path.sep).join('/');
  const parts = normalized.split('/');
  if (isSensitiveFile(normalized) || normalized.endsWith('.log')) return false;
  if (parts.some((part) => skippedDirectories.has(part))) return false;
  return allowedDirectories.includes(parts[0]) || allowedRootFiles.includes(normalized);
}

function currentFiles() {
  const files = new Set();
  function walk(directory) {
    let entries;
    try {
      entries = fs.readdirSync(directory, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const absolute = path.join(directory, entry.name);
      const rel = relative(absolute);
      if (entry.isDirectory()) {
        if (!skippedDirectories.has(entry.name)) walk(absolute);
      } else if (entry.isFile() && isAllowed(rel)) {
        files.add(rel);
      }
    }
  }
  for (const name of allowedDirectories) walk(path.join(root, name));
  for (const name of allowedRootFiles) {
    const absolute = path.join(root, name);
    if (fs.existsSync(absolute) && fs.statSync(absolute).isFile() && isAllowed(name)) files.add(name);
  }
  return [...files].sort();
}

function fingerprint() {
  const result = {};
  const files = new Set([...currentFiles(), ...trackedFiles()]);
  for (const file of files) {
    if (forbidden(file)) continue;
    try {
      result[file] = crypto.createHash('sha256').update(fs.readFileSync(path.join(root, file))).digest('hex');
    } catch {
      result[file] = 'missing';
    }
  }
  return JSON.stringify(result);
}

function run(args) {
  return spawnSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 10 * 1024 * 1024,
    env: { ...process.env, GIT_SSH_COMMAND: sshCommand },
  });
}

function output(result) {
  return (result.stderr || result.stdout || `git exited with ${result.status}`).trim();
}

function trackedFiles() {
  const result = run(['ls-files', '-z']);
  if (result.status !== 0) throw new Error(output(result));
  return result.stdout.split('\0').filter(Boolean);
}

function forbidden(file) {
  const normalized = file.split(path.sep).join('/');
  return (
    isSensitiveFile(normalized) ||
    normalized.startsWith('data/') || normalized.includes('/data/') ||
    normalized.includes('node_modules/') || normalized.includes('dist/') ||
    normalized.includes('__pycache__/')
  );
}

function stageAndCommit() {
  const tracked = trackedFiles();
  const trackedSet = new Set(tracked);
  const files = [...new Set([...currentFiles(), ...tracked])]
    .filter((file) => !forbidden(file) && (isAllowed(file) || trackedSet.has(file)))
    .sort();
  if (files.length === 0) return false;

  const added = run(['add', '-A', '--', ...files]);
  if (added.status !== 0) throw new Error(output(added));

  const stagedResult = run(['diff', '--cached', '--name-only']);
  if (stagedResult.status !== 0) throw new Error(output(stagedResult));
  const staged = stagedResult.stdout.split('\n').map((line) => line.trim()).filter(Boolean);
  const unsafe = staged.filter(
    (file) => forbidden(file) || (!isAllowed(file) && !trackedSet.has(file))
  );
  if (unsafe.length > 0) throw new Error(`Refusing to upload sensitive or out-of-scope paths: ${unsafe.join(', ')}`);
  if (staged.length === 0) return false;

  const committed = run([
    '-c', 'user.name=Alfa Games Automation',
    '-c', 'user.email=alfa-games@users.noreply.github.com',
    'commit', '-m', `Auto upload ${new Date().toISOString()}`,
  ]);
  if (committed.status !== 0) throw new Error(output(committed));
  return true;
}

function writeStatus(extra = {}) {
  fs.writeFileSync(statusFile, JSON.stringify({
    watching: true,
    updatedAt: new Date().toISOString(),
    ...extra,
  }, null, 2));
}

// Start with an empty fingerprint so edits made while the watcher was stopped
// are synchronized on the first tick as well.
let lastFingerprint = '';
let pendingPush = false;
let busy = false;
let nextPushAttempt = 0;

async function tick() {
  if (busy) return;
  busy = true;
  try {
    const current = fingerprint();
    if (!pendingPush && current !== lastFingerprint) {
      const committed = stageAndCommit();
      lastFingerprint = fingerprint();
      if (committed) {
        pendingPush = true;
        console.log('Changes detected; committing and pushing...');
      }
    }

    if (pendingPush && Date.now() >= nextPushAttempt) {
      const pushed = run(['push', 'github-ssh', 'main']);
      if (pushed.status !== 0) throw new Error(output(pushed));
      pendingPush = false;
      nextPushAttempt = 0;
      writeStatus({ lastPush: new Date().toISOString(), lastError: null, pendingPush: false });
      console.log('Upload complete.');
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    writeStatus({ lastError: message, pendingPush });
    console.error(`Auto upload error: ${message}`);
    lastFingerprint = fingerprint();
    nextPushAttempt = Date.now() + 15000;
  } finally {
    busy = false;
  }
}

const timer = setInterval(tick, 2000);
function shutdown() {
  clearInterval(timer);
  writeStatus({ watching: false });
  process.exit(0);
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

writeStatus({ lastError: null, pendingPush: false });
console.log('GitHub auto-upload watcher started.');
void tick();

// Automatic uploads are enabled.
