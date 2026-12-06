/**
 * Frees dev ports (5000, 5173) if held by orphaned Agro-Wish server.js / vite processes
 * from a previous interrupted run, without touching unrelated applications.
 */
const { execFileSync } = require('child_process');
const path = require('path');

if (process.platform !== 'win32') {
  process.exit(0);
}

const ROOT_DIR = path.resolve(__dirname, '..').toLowerCase();
const TARGET_PORTS = new Set([5000, 5173]);

try {
  const netstatOut = execFileSync('netstat', ['-ano', '-p', 'TCP'], { encoding: 'utf8', timeout: 3000 });
  const pidsToCheck = new Set();

  for (const line of netstatOut.split(/\r?\n/)) {
    if (!line.includes('LISTENING')) continue;
    const parts = line.trim().split(/\s+/);
    if (parts.length < 5) continue;
    const localAddr = parts[1];
    const pid = parseInt(parts[parts.length - 1], 10);
    const portMatch = localAddr.match(/:(\d+)$/);
    if (!portMatch || isNaN(pid) || pid <= 0) continue;
    const port = parseInt(portMatch[1], 10);
    if (TARGET_PORTS.has(port) && pid !== process.pid && pid !== process.ppid) {
      pidsToCheck.add(pid);
    }
  }

  if (pidsToCheck.size === 0) {
    process.exit(0);
  }

  const filterExpr = [...pidsToCheck].map((id) => `ProcessId=${id}`).join(' OR ');
  const psCmd = `Get-CimInstance Win32_Process -Filter "${filterExpr}" | Select-Object ProcessId, Name, CommandLine | ConvertTo-Json -Compress`;
  const procOut = execFileSync('powershell', ['-NoProfile', '-Command', psCmd], {
    encoding: 'utf8',
    timeout: 4000
  }).trim();

  if (!procOut) process.exit(0);
  const parsed = JSON.parse(procOut);
  const procs = Array.isArray(parsed) ? parsed : [parsed];

  for (const proc of procs) {
    const cmd = String(proc.CommandLine || '').toLowerCase();
    const name = String(proc.Name || '').toLowerCase();
    const isAgroWishNode =
      name === 'node.exe' &&
      (cmd.includes(ROOT_DIR) || cmd.includes('server.js') || cmd.includes('vite.js'));

    if (isAgroWishNode) {
      try {
        process.kill(proc.ProcessId, 'SIGKILL');
        console.log(`[predev] Stopped stale Agro-Wish dev process (PID ${proc.ProcessId}).`);
      } catch {
        // Ignore if already exited
      }
    }
  }
} catch {
  // Never block startup if inspection fails in restricted environments
}
