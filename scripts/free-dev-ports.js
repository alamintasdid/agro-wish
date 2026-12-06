/**
 * Frees dev ports (backend PORT from backend/.env or 5000, plus 5173/5174 in full mode)
 * and stops stale Agro-Wish watcher/dev process trees from prior interrupted runs,
 * while preserving the current npm invocation's ancestor chain.
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

if (process.platform !== 'win32') {
  process.exit(0);
}

const ROOT_DIR = path.resolve(__dirname, '..').toLowerCase();
const BACKEND_ONLY = process.argv.includes('--backend-only');

function readBackendPort() {
  try {
    const envPath = path.join(__dirname, '..', 'backend', '.env');
    if (fs.existsSync(envPath)) {
      const content = fs.readFileSync(envPath, 'utf8');
      const match = content.match(/^\s*PORT\s*=\s*(\d+)\s*$/m);
      if (match) {
        const parsed = parseInt(match[1], 10);
        if (parsed > 0 && parsed < 65536) return parsed;
      }
    }
  } catch {
    // Fallback to default port 5000
  }
  return 5000;
}

function getListeningPortPids(targetPorts) {
  const portPids = new Set();
  try {
    const netstatOut = execFileSync('netstat', ['-ano', '-p', 'TCP'], {
      encoding: 'utf8',
      timeout: 3000
    });
    for (const line of netstatOut.split(/\r?\n/)) {
      if (!line.includes('LISTENING')) continue;
      const parts = line.trim().split(/\s+/);
      if (parts.length < 5) continue;
      const portMatch = parts[1].match(/:(\d+)$/);
      const pid = parseInt(parts[parts.length - 1], 10);
      if (portMatch && !isNaN(pid) && pid > 0 && targetPorts.has(parseInt(portMatch[1], 10))) {
        portPids.add(pid);
      }
    }
  } catch {
    // Ignore netstat errors
  }
  return portPids;
}

function sleepSync(ms) {
  const sharedBuffer = new SharedArrayBuffer(4);
  const int32 = new Int32Array(sharedBuffer);
  Atomics.wait(int32, 0, 0, ms);
}

const backendPort = readBackendPort();
const TARGET_PORTS = BACKEND_ONLY ? new Set([backendPort]) : new Set([backendPort, 5173, 5174]);

try {
  const psAll =
    'Get-CimInstance Win32_Process | Select-Object ProcessId, ParentProcessId, Name, CommandLine | ConvertTo-Json -Compress';
  const rawProcs = execFileSync('powershell', ['-NoProfile', '-Command', psAll], {
    encoding: 'utf8',
    timeout: 5000
  }).trim();

  if (!rawProcs) process.exit(0);
  const parsed = JSON.parse(rawProcs);
  const procs = Array.isArray(parsed) ? parsed : [parsed];

  const byPid = new Map();
  for (const p of procs) {
    byPid.set(p.ProcessId, p);
  }

  // Protect this script and every ancestor process (npm -> concurrently/pwsh -> terminal)
  const protectedPids = new Set();
  let cur = process.pid;
  for (let i = 0; i < 20 && cur && !protectedPids.has(cur); i++) {
    protectedPids.add(cur);
    const info = byPid.get(cur);
    cur = info ? info.ParentProcessId : null;
  }

  const portPids = getListeningPortPids(TARGET_PORTS);
  const pidsToKill = new Set();

  for (const p of procs) {
    if (protectedPids.has(p.ProcessId)) continue;
    const name = String(p.Name || '').toLowerCase();
    const rawCmd = String(p.CommandLine || '').trim();
    const cmd = rawCmd.toLowerCase();
    if (name !== 'node.exe') continue;

    const isPortHolder = portPids.has(p.ProcessId);
    const isWatchServer =
      /^node(\.exe)?\s+--watch\s+server\.js$/i.test(rawCmd) ||
      cmd === 'node  --watch server.js' ||
      cmd === 'node --watch server.js';

    const isProjectProcess = BACKEND_ONLY
      ? cmd.includes(ROOT_DIR) && (cmd.includes('nodemon') || cmd.includes('server.js'))
      : cmd.includes(ROOT_DIR) &&
        (cmd.includes('vite.js') ||
          cmd.includes('concurrently') ||
          cmd.includes('nodemon') ||
          cmd.includes('server.js'));

    if (isPortHolder || isProjectProcess || isWatchServer) {
      pidsToKill.add(p.ProcessId);
    }
  }

  let killedAny = false;
  for (const pid of pidsToKill) {
    try {
      execFileSync('taskkill', ['/PID', String(pid), '/T', '/F'], {
        stdio: 'ignore',
        timeout: 3000
      });
      killedAny = true;
      console.log(`[predev] Stopped stale Agro-Wish dev process tree (PID ${pid}).`);
    } catch {
      // Ignore if already exited as part of a parent's /T kill
    }
  }

  if (killedAny) {
    for (let attempt = 0; attempt < 10; attempt++) {
      if (getListeningPortPids(TARGET_PORTS).size === 0) break;
      sleepSync(150);
    }
  }
} catch {
  // Never block startup if inspection fails in restricted environments
}
