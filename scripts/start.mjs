import { spawn, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { createServer } from 'node:net'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

const windows = process.platform === 'win32'
const python = windows ? '.venv\\Scripts\\python.exe' : '.venv/bin/python'
const vite = 'node_modules/vite/bin/vite.js'
const children = new Set()
let stopping = false

const [nodeMajor, nodeMinor] = process.versions.node.split('.').map(Number)
if (nodeMajor < 20 || (nodeMajor === 20 && nodeMinor < 19) || (nodeMajor === 22 && nodeMinor < 12)) {
  console.error('VNORA requires Node.js 20.19+, 22.12+ or 24+. Install the current LTS release and retry.')
  process.exit(1)
}

function run(command, ...args) {
  const result = spawnSync(command, args, { stdio: 'inherit' })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`${command} failed. See the output above.`)
}

async function checkPort(host, port) {
  await new Promise((resolve, reject) => {
    const server = createServer()
    server.once('error', () =>
      reject(new Error(`Cannot use ${host}:${port}. Stop any previous server first.`)),
    )
    server.listen(port, host, () => server.close(resolve))
  })
}

function prepare() {
  const uv = spawnSync('uv', ['--version'], { stdio: 'ignore' }).status === 0
  if (!existsSync(python)) {
    console.log('Creating the local Python environment…')
    if (uv) run('uv', 'venv', '--python', '3.13', '.venv')
    else {
      const candidates = windows
        ? [['py', '-3.13'], ['py', '-3.12'], ['py', '-3.11'], ['py', '-3.10'], ['python']]
        : [['python3.13'], ['python3.12'], ['python3.11'], ['python3.10'], ['python3']]
      const probe = 'import sys; raise SystemExit(0 if sys.version_info >= (3, 10) else 1)'
      const interpreter = candidates.find(([command, ...args]) => {
        const result = spawnSync(command, [...args, '-c', probe], { stdio: 'ignore' })
        return !result.error && result.status === 0
      })
      if (!interpreter)
        throw new Error(
          'Python 3.10+ or uv is required. Install uv from https://docs.astral.sh/uv/ and run again.',
        )
      run(interpreter[0], ...interpreter.slice(1), '-m', 'venv', '.venv')
    }
  }
  if (uv) run('uv', 'pip', 'install', '--python', python, '-r', 'requirements.txt')
  else run(python, '-m', 'pip', 'install', '--disable-pip-version-check', '-r', 'requirements.txt')
  if (process.argv.includes('--models')) {
    const wheel = [
      '--only-binary',
      'llama-cpp-python',
      '--extra-index-url',
      'https://abetlen.github.io/llama-cpp-python/whl/cpu',
      'llama-cpp-python==0.3.38',
    ]
    if (uv) run('uv', 'pip', 'install', '--python', python, ...wheel)
    else run(python, '-m', 'pip', 'install', ...wheel)
    run(python, 'scripts/models.py')
  }

  if (!existsSync(vite)) {
    console.log('Installing frontend dependencies…')
    if (windows) run('cmd.exe', '/d', '/c', 'npm ci')
    else run('npm', 'ci')
  }
  if (!process.env.ROSTER_PATH && !existsSync('.data/roster.json')) {
    const file = 'TBO_Master_HR_Dummy_Data.xlsx'
    const workbook = [file, join(homedir(), 'Downloads', file)].find(existsSync)
    if (workbook) run(python, '-m', 'server.importer', workbook)
    else console.log('No synthetic workbook found. Using the built-in sample.')
  }
}

function stop(code = 0) {
  if (stopping) return
  stopping = true
  process.exitCode = code
  for (const child of children) {
    if (!child.pid) continue
    // Windows virtual environments can launch Python through a redirector.
    if (windows) spawnSync('taskkill', ['/pid', String(child.pid), '/t', '/f'], { stdio: 'ignore' })
    else child.kill('SIGTERM')
  }
}

function start(name, command, ...args) {
  const child = spawn(command, args, { stdio: 'inherit' })
  children.add(child)
  child.on('error', (error) => {
    console.error(`${name}: ${error.message}`)
    stop(1)
  })
  child.on('exit', (code, signal) => {
    children.delete(child)
    if (stopping) return
    if (signal === 'SIGINT') return stop()
    console.error(`${name} stopped (${signal || code}). Shutting down VNORA.`)
    stop(1)
  })
}

try {
  await checkPort('127.0.0.1', 8100)
  await checkPort('localhost', 5173)
  prepare()
  process.on('SIGINT', () => stop())
  process.on('SIGTERM', () => stop())
  process.on('SIGHUP', () => stop())
  start('API', python, '-m', 'uvicorn', 'server.main:app', '--host', '127.0.0.1', '--port', '8100')

  // Let the API initialize the database before the worker opens it.
  const deadline = Date.now() + 30000
  while (!stopping) {
    const response = await fetch('http://127.0.0.1:8100/openapi.json', {
      signal: AbortSignal.timeout(1000),
    }).catch(() => null)
    if (response?.ok && (await response.json()).paths?.['/api/demo']) break
    if (Date.now() > deadline) throw new Error('API startup timed out.')
    await delay(200)
  }
  if (!stopping) {
    start('Worker', python, '-m', 'server.worker')
    start('Frontend', process.execPath, vite, '--host', 'localhost', '--port', '5173', '--strictPort')
    console.log('VNORA: http://localhost:5173 · Press Ctrl+C to stop all three services.')
  }
} catch (error) {
  console.error(`VNORA: ${error.message}`)
  stop(1)
}
