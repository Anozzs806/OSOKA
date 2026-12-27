const { spawnSync } = require('node:child_process')
const { join } = require('node:path')
const csc = join(process.env.SystemRoot, 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe')
const build = spawnSync(
  csc,
  [
    '/nologo',
    '/unsafe',
    '/platform:x64',
    '/optimize+',
    '/out:' + join('resources', 'Loopback.exe'),
    join('resources', 'Loopback.cs'),
  ],
  { stdio: 'inherit' },
)
if (build.status !== 0)
  throw Error('Could not build the WASAPI bridge. Check the .NET Framework 4.8 installation.')
