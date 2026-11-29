import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const exec = promisify(execFile)
const cli = fileURLToPath(new URL('../../cli/pixora.mjs', import.meta.url))

async function serve(t, handler) {
  const requests = []
  const server = createServer(async (req, res) => {
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    const body = chunks.length ? JSON.parse(Buffer.concat(chunks)) : undefined
    const request = { method: req.method, path: req.url.replace(/^\/api\/v1/, ''), headers: req.headers, body }
    requests.push(request)
    const { status = 200, payload, headers } = handler(request)
    res.writeHead(status, { 'Content-Type': 'application/json', ...headers })
    res.end(Buffer.isBuffer(payload) ? payload : JSON.stringify(payload))
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  t.after(() => new Promise(resolve => server.close(resolve)))
  const url = `http://127.0.0.1:${server.address().port}`
  const run = (...args) => exec(process.execPath, [cli, ...args], {
    env: { PIXORA_URL: url, PIXORA_TOKEN: 'fixture-token' },
  })
  const result = async (...args) => {
    const { stdout, stderr } = await run(...args, '--json')
    assert.equal(stderr, '')
    assert.equal(stdout.trim().split('\n').length, 1)
    return JSON.parse(stdout)
  }
  return { url, run, result, requests }
}

function failure(pattern) {
  return error => {
    assert.equal(error.code, 1)
    assert.equal(error.stdout, '')
    assert.match(error.stderr, pattern)
    assert.doesNotMatch(error.stderr, /fixture-token|flag-token/)
    return true
  }
}

test('help, unknown flags, incorrect positions, and missing arguments', async t => {
  const { run, requests } = await serve(t, () => ({ status: 500 }))
  assert.match((await run('-h')).stdout, /designs handoff/)
  assert.match((await run('designs', 'get', '--help')).stdout, /designs get <designId>/)
  for (const [args, message] of [
    [[], /Choose a command/],
    [['designs', 'get'], /Usage: pixora designs get/],
    [['designs', 'list', 'extra'], /Usage/],
    [['designs', 'list', '--unknown'], /Unknown option/],
    [['designs', 'list', '--token'], /requires a value/],
    [['designs', 'list', '--json=true'], /does not take a value/],
    [['designs', 'list', '--title', 'Hi'], /not valid/],
    [['designs', 'create'], /Supply --template/],
    [['designs', 'create', '--template', 'a', '--width', '99'], /--width must/],
    [['designs', 'patch', 'draft'], /Supply --title/],
    [['designs', 'patch', 'draft', '--command', '{bad'], /valid JSON/],
    [['renders', 'download', 'job'], /Supply --out/],
    [['designs', 'handoff', 'draft', '--scope', 'view'], /--create-share/],
    [['designs', 'render', 'draft', '--quality', '101'], /--quality must/],
    [['designs', 'render', 'draft', '--scale', '4'], /--scale must/],
    [['designs', 'render', 'draft', '--format', 'gif'], /--format must/],
    [['designs', 'render', 'draft', '--timeout', '0'], /--timeout must/],
  ]) {
    await assert.rejects(run(...args), failure(message))
  }
  assert.equal(requests.length, 0)
})

test('templates, design reads, template and document creation, patch and ETag commands', async t => {
  const templates = [{ id: 'a', category: 'Social' }, { id: 'b', category: 'Poster' }]
  const lint = { summary: { errors: 0, warnings: 1 } }
  const document = { name: 'Document', pages: [] }
  const setText = { op: 'set_text', text: 'Ready' }
  const move = { op: 'move_element', x: 30, y: 40 }
  let revision = 1
  const draft = () => ({ id: 'draft', revision })
  const { url, run, result, requests } = await serve(t, ({ method, path }) => {
    if (path === '/templates') return { payload: { data: templates } }
    if (path === '/designs/draft/lint') return { payload: { data: lint } }
    if (path === '/designs' && method === 'GET') return { payload: { data: [draft()] } }
    if (method === 'PATCH' || path.endsWith('/commands')) revision++
    return { status: path === '/designs' ? 201 : 200, payload: { data: draft() }, headers: { ETag: `"rev-${revision}"` } }
  })
  const directory = await mkdtemp(join(tmpdir(), 'pixora-cli-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const docFile = join(directory, 'design.json')
  const commandsFile = join(directory, 'commands.json')
  await writeFile(docFile, JSON.stringify(document))
  await writeFile(commandsFile, JSON.stringify([setText, move]))

  assert.deepEqual(await result('--url', url, '--token', 'flag-token', 'templates', 'list', '--category', 'social'), [templates[0]])
  assert.equal(requests.at(-1).headers.authorization, 'Bearer flag-token')
  assert.deepEqual(JSON.parse((await run('templates', 'list')).stdout), templates)
  assert.deepEqual(await result('designs', 'list'), [draft()])
  assert.deepEqual(await result('designs', 'get', 'draft'), draft())
  assert.deepEqual(await result('designs', 'lint', 'draft'), lint)
  await result('designs', 'create', '--template', 'a', '--title', 'Draft', '--width', '300', '--height', '400')
  assert.deepEqual(requests.at(-1).body, { template_id: 'a', title: 'Draft', width: 300, height: 400 })
  await result('designs', 'create', '--template', 'a', '--document', docFile)
  assert.deepEqual(requests.at(-1).body, { title: 'Document', document })

  const patched = await result('designs', 'patch', 'draft', '--title', 'Patch', '--document', docFile,
    '--commands', commandsFile, '--command', JSON.stringify(setText))
  const patchRequests = requests.slice(-4)
  assert.deepEqual(patchRequests.map(r => r.method), ['PATCH', 'POST', 'POST', 'POST'])
  assert.deepEqual(patchRequests[0].body, { title: 'Patch', document })
  assert.deepEqual(patchRequests.slice(1).map(r => r.body), [setText, move, setText])
  assert.deepEqual(patchRequests.slice(1).map(r => r.headers['if-match']), ['"rev-2"', '"rev-3"', '"rev-4"'])
  assert.equal(patched.revision, 5)

  await writeFile(commandsFile, JSON.stringify(move))
  await result('designs', 'patch', 'draft', '--commands', commandsFile)
  assert.equal(requests.at(-2).method, 'GET')
  assert.equal(requests.at(-1).headers['if-match'], '"rev-5"')
  assert.deepEqual(requests.at(-1).body, move)
})

test('render, status polling, timeouts, failures and binary downloads', async t => {
  const bytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0xff])
  let polls = 0
  const { run, result, requests } = await serve(t, ({ path }) => {
    if (path.endsWith('/artifact')) return { payload: bytes }
    if (path.endsWith('/renders')) {
      polls = 0
      return { status: 202, payload: { data: { id: 'job', status: 'queued' } } }
    }
    const id = path.split('/').at(-1)
    if (id === 'fail') return { payload: { data: { id, status: 'failed', error_message: 'Conversion failed' } } }
    const status = id === 'stall' || ++polls < 2 ? 'processing' : 'succeeded'
    return { payload: { data: { id, status } } }
  })
  const directory = await mkdtemp(join(tmpdir(), 'pixora-render-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const file = join(directory, 'draft.png')
  assert.equal((await result('designs', 'render', 'draft')).status, 'queued')
  assert.equal(requests.length, 1)
  assert.equal((await result('renders', 'status', 'job')).status, 'processing')
  assert.equal((await result('renders', 'status', 'job', '--wait', '--poll-interval', '5')).status, 'succeeded')
  const rendered = await result('designs', 'render', 'draft', '--format', 'png', '--scale', '2',
    '--out', file, '--poll-interval', '5', '--timeout', '2000')
  assert.equal(rendered.status, 'succeeded')
  assert.equal(rendered.out, file)
  assert.deepEqual(requests.at(-4).body, { format: 'png', scale: 2 })
  assert.deepEqual(await readFile(file), bytes)
  const second = join(directory, 'copy.png')
  assert.deepEqual(await result('renders', 'download', 'job', '--out', second), { render_id: 'job', out: second })
  assert.deepEqual(await readFile(second), bytes)
  await assert.rejects(run('renders', 'status', 'fail'), failure(/failed: Conversion failed/))
  await assert.rejects(run('renders', 'status', 'stall', '--wait', '--poll-interval', '1000', '--timeout', '100'),
    failure(/timed out after 100 ms/))
})

test('render accepts all publishing formats and forwards encoding options', async t => {
  const { result, requests } = await serve(t, () => ({ status: 202, payload: { data: { id: 'job', status: 'queued' } } }))
  for (const format of ['png', 'jpeg', 'webp', 'svg', 'pdf']) {
    await result('designs', 'render', 'draft', '--format', format, '--scale', '3', '--quality', '75', '--transparent')
    assert.deepEqual(requests.at(-1).body, { format, scale: 3, quality: 75, transparent: true })
  }
})

test('scoped shares and owner handoff payloads', async t => {
  const design = { id: 'draft', title: 'Review', studio_url: 'http://example.test/?design=draft', updated_at: '2026-11-27T00:00:00Z' }
  const share = { url: 'http://example.test/share/review', share_link: { role: 'comment' } }
  const { result, requests } = await serve(t, ({ method }) => method === 'POST'
    ? { status: 201, payload: share } : { payload: { data: design } })
  const expires = '2027-01-01T00:00:00Z'
  assert.deepEqual(await result('designs', 'share', 'draft', '--scope', 'comment', '--expires-at', expires), share)
  assert.deepEqual(requests.at(-1).body, { role: 'comment', expires_at: expires })
  assert.equal(requests.at(-1).path, '/designs/draft/share-links')
  const handoff = { design_id: design.id, title: design.title, studio_url: design.studio_url, updated_at: design.updated_at }
  assert.deepEqual(await result('designs', 'handoff', 'draft'), handoff)
  assert.equal(requests.length, 2)
  assert.deepEqual(await result('designs', 'handoff', 'draft', '--create-share', '--scope', 'remix', '--expires-at', expires),
    { ...handoff, share_url: share.url })
  assert.deepEqual(requests.at(-1).body, { role: 'remix', expires_at: expires })
})

test('HTTP errors report useful context and never echo the token', async t => {
  const { run } = await serve(t, ({ path, method }) => {
    if (path.includes('server-error')) return { status: 502, payload: 'Gateway error' }
    if (path.endsWith('/commands')) return { status: 412, payload: { error: { message: 'Revision changed' } } }
    if (method === 'PATCH') return { payload: { data: {} }, headers: { ETag: '"rev-2"' } }
    return { status: 401, payload: { error: { message: 'Rejected fixture-token and flag-token' } } }
  })
  await assert.rejects(run('--token=flag-token', 'designs', 'list'), failure(/HTTP 401.*Set a valid PIXORA_TOKEN/))
  await assert.rejects(run('designs', 'get', 'server-error'), failure(/HTTP 502/))
  await assert.rejects(run('designs', 'patch', 'draft', '--title', 'Review', '--command', '{"op":"move_element"}'),
    failure(/after 0 applied command\(s\) and the PATCH update.*HTTP 412.*latest draft/))
})
