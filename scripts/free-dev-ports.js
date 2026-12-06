/**
 * Frees dev ports (5000, 5173) and stops any stale Agro-Wish watcher/dev trees
 * (`concurrently`, `node --watch server.js`, `vite.js`, `server.js`) from prior
 * interrupted runs, while preserving the current npm invocation's ancestor chain.
 */
const { execFileSync } = require('child_process');
const path = require('path');

if (process.platform !== 'win32') {
  process.exit(0);
}

const ROOT_DIR = path.resolve(__dirname, '..').toLowerCase();
const TARGET_PORTS = new Set([5000, 5173]);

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
  for (let i = 0; i < 16 && cur && !protectedPids.has(cur); i++) {
    protectedPids.add(cur);
    const info = byPid.get(cur);
    cur = info ? info.ParentProcessId : null;
  }

  // Also collect any PID listening on target ports 5000 or 5173
  const portPids = new Set();
  try {
    const netstatOut = execFileSync('netstat', ['-ano', '-p', 'TCP'], { encoding: 'utf8', timeout: 3000 });
    for (const line of netstatOut.split(/\r?\n/)) {
      if (!line.includes('LISTENING')) continue;
      const parts = line.trim().split(/\s+/);
      if (parts.length < 5) continue;
      const portMatch = parts[1].match(/:(\d+)$/);
      const pid = parseInt(parts[parts.length - 1], 10);
      if (portMatch && !isNaN(pid) && TARGET_PORTS.has(parseInt(portMatch[1], 10))) {
        portPids.add(pid);
      }
    }
  } catch {
    // ignore netstat errors
  }

  const pidsToKill = new Set();
  for (const p of procs) {
    if (protectedPids.has(p.ProcessId)) continue;
    const name = String(p.Name || '').toLowerCase();
    const cmd = String(p.CommandLine || '').toLowerCase();
    if (name !== 'node.exe') continue;

    const isProjectWatcherOrVite =
      cmd.includes(ROOT_DIR) &&
      (cmd.includes('vite.js') || cmd.includes('concurrently') || cmd.includes('nodemon') || cmd.includes('server.js'));

    const isWatchServer = cmd === 'node  --watch server.js' || cmd === 'node --watch server.js';
    const isPortHolder =
      portPids.has(p.ProcessId) &&
      (cmd.includes(ROOT_DIR) || cmd.includes('server.js') || cmd.includes('vite.js'));

    if (isProjectWatcherOrVite || isWatchServer || isPortHolder) {
      pidsToKill.add(p.ProcessId);
    }
  }

  for (const pid of pidsToKill) {
    try {
      execFileSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore', timeout: 3000 });
      console.log(`[predev] Stopped stale Agro-Wish dev process tree (PID ${pid}).`);
    } catch {
      // Ignore if already exited as part of a parent's /T kill
    }
  }
} catch {
  // Never block startup if inspection fails in restricted environments
}
