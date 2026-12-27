// Read only session categories and capabilities. Never log track or cover data.
const { spawn } = require('node:child_process')
const child = spawn(
  'powershell.exe',
  ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', 'resources/smtc-bridge.ps1'],
  { windowsHide: true },
)
let read = false
require('node:readline')
  .createInterface({ input: child.stdout })
  .on('line', (line) => {
    const m = JSON.parse(line)
    if (m.type === 'sessions') {
      if (read) return
      read = true
      console.log('Current source', m.current)
      console.log(
        m.sessions.map((s) => ({
          app: s.app,
          status: s.status,
          type: s.kind,
          controls: s.controls,
          duration: s.end > 0,
        })),
      )
      if (!process.argv.includes('--art')) child.kill()
    } else if (m.type === 'art') {
      console.log('Cover', m.key.split('|')[0], m.data.length)
    } else if (m.type === 'error') console.error(m.message)
  })
child.stderr.pipe(process.stderr)
const timer = setTimeout(() => child.kill(), 3500)
child.on('exit', () => {
  clearTimeout(timer)
  process.exitCode = read ? 0 : 1
})

