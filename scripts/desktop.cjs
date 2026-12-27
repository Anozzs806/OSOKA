const { spawnSync } = require('node:child_process')
const { join } = require('node:path')
const csc = join(process.env.SystemRoot, 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe')
const result = spawnSync(
  csc,
  [
    '/nologo',
    '/platform:x64',
    '/optimize+',
    ...['WindowsBase', 'UIAutomationClient', 'UIAutomationTypes'].map(
      (name) =>
        '/reference:' +
        join(process.env.SystemRoot, 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'WPF', name + '.dll'),
    ),
    '/out:' + join('resources', 'Desktop.exe'),
    join('resources', 'Desktop.cs'),
  ],
  { stdio: 'inherit' },
)
if (result.status !== 0) throw Error('Desktop bridge compilation failed.')
