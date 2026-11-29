#!/usr/bin/env node
import { readFile } from 'node:fs/promises'
import { createClient } from './lib/client.mjs'

const commands = {
  'templates list':    { args: '', flags: ['category'] },
  'designs list':      { args: '', flags: [] },
  'designs get':       { args: '<designId>', flags: [] },
  'designs create':    { args: '', flags: ['template', 'title', 'width', 'height', 'document'] },
  'designs patch':     { args: '<designId>', flags: ['title', 'document', 'commands', 'command'] },
  'designs lint':      { args: '<designId>', flags: [] },
  'designs render':    { args: '<designId>', flags: ['format', 'scale', 'quality', 'transparent', 'wait', 'poll-interval', 'timeout', 'out'] },
  'renders status':    { args: '<renderId>', flags: ['wait', 'poll-interval', 'timeout'] },
  'renders download':  { args: '<renderId>', flags: ['out'] },
  'designs share':     { args: '<designId>', flags: ['scope', 'expires-at'] },
  'designs handoff':   { args: '<designId>', flags: ['create-share', 'scope', 'expires-at'] },
}

const globalFlags = ['url', 'token', 'json', 'help']
const booleans = ['json', 'help', 'wait', 'create-share', 'transparent']
const options = new Set([...globalFlags, ...Object.values(commands).flatMap(command => command.flags)])

function parseArgs(argv) {
  const flags = Object.create(null)
  const positionals = []
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index]
    if (arg === '--') {
      positionals.push(...argv.slice(index + 1))
      break
    }
    if (!arg.startsWith('-')) {
      positionals.push(arg)
      continue
    }
    const [option, ...value] = arg.split('=')
    const name = option === '-h' ? 'help' : option.startsWith('--') ? option.slice(2) : ''
    if (!options.has(name)) throw new Error(`Unknown option ${option}. Run pixora --help for usage.`)
    if (booleans.includes(name)) {
      if (value.length) throw new Error(`${option} does not take a value.`)
      flags[name] = true
      continue
    }
    if (!value.length && (!argv[index + 1] || argv[index + 1].startsWith('-'))) {
      throw new Error(`${option} requires a value.`)
    }
    flags[name] = value.length ? value.join('=') : argv[++index]
  }
  return { flags, positionals }
}

function usage(command) {
  if (!command) {
    return ['Usage: pixora [--url <baseUrl>] [--token <bearerToken>] [--json] <command>',
      'Authentication: PIXORA_URL and PIXORA_TOKEN',
      ...Object.keys(commands).map(usage)].join('\n')
  }
  const { args, flags } = commands[command]
  return ['pixora', command, args, ...flags.map(flag => {
    const option = '--' + flag + (booleans.includes(flag) ? '' : ' <value>')
    return command === 'renders download' ? option : '[' + option + ']'
  })].filter(Boolean).join(' ')
}

function object(value, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`${label} must be a JSON object.`)
  return value
}

function json(text, label) {
  try { return JSON.parse(text) }
  catch { throw new Error(`${label} must contain valid JSON.`) }
}

async function jsonFile(path, label) {
  return json(await readFile(path, 'utf8'), label)
}

function integer(value, flag, min, max) {
  if (value === undefined) return undefined
  const number = Number(value)
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(number) || number < min || number > max) {
    throw new Error(`--${flag} must be an integer between ${min} and ${max}.`)
  }
  return number
}

function choice(value, flag, allowed) {
  if (!allowed.includes(value)) throw new Error(`--${flag} must be one of ${allowed.join(', ')}.`)
  return value
}

function waitOptions(flags) {
  return {
    wait: Boolean(flags.wait || flags.out),
    interval: integer(flags['poll-interval'], 'poll-interval', 1, 2_147_483_647) ?? 1000,
    timeout: integer(flags.timeout, 'timeout', 1, 2_147_483_647) ?? 120_000,
  }
}

async function execute(client, command, id, flags) {
  const designPath = '/designs/' + encodeURIComponent(id)
  const get = async path => (await client.request(path)).payload.data
  const post = async (path, body) => (await client.request(path, { method: 'POST', body })).payload
  const share = async () => post(designPath + '/share-links', {
    role: choice(flags.scope ?? 'view', 'scope', ['view', 'comment', 'remix']),
    expires_at: flags['expires-at'],
  })

  switch (command) {
    case 'templates list': {
      const templates = await get('/templates')
      return flags.category === undefined ? templates
        : templates.filter(({ category }) => category.toLowerCase() === flags.category.toLowerCase())
    }
    case 'designs list': return get('/designs')
    case 'designs get': return get(designPath)
    case 'designs lint': return get(designPath + '/lint')
    case 'designs create': {
      if (!flags.template && !flags.document) throw new Error('Supply --template <templateId> or --document <file.json>.')
      const document = flags.document ? object(await jsonFile(flags.document, '--document'), '--document') : undefined
      const title = flags.title ?? document?.name
      if (document && !title) throw new Error('Supply --title or provide a name in the document.')
      const result = await post('/designs', {
        template_id: document ? undefined : flags.template,
        title, document,
        width: integer(flags.width, 'width', 100, 4096),
        height: integer(flags.height, 'height', 100, 4096),
      })
      return result.data
    }
    case 'designs patch': {
      const document = flags.document ? object(await jsonFile(flags.document, '--document'), '--document') : undefined
      const file = flags.commands ? await jsonFile(flags.commands, '--commands') : []
      const batch = (Array.isArray(file) ? file : [file]).map(item => object(item, '--commands entry'))
      if (flags.command !== undefined) batch.push(object(json(flags.command, '--command'), '--command'))
      const patch = flags.title !== undefined || document
      if (!patch && !batch.length) throw new Error('Supply --title, --document, --commands, or --command.')
      let response = patch
        ? await client.request(designPath, { method: 'PATCH', body: { title: flags.title, document } })
        : await client.request(designPath)
      let applied = 0
      for (const body of batch) {
        try {
          if (!response.etag) throw new Error('Pixora did not send a revision ETag. Fetch the design and check the server version.')
          response = await client.request(designPath + '/commands', { method: 'POST', body, etag: response.etag })
          applied++
        } catch (error) {
          throw new Error(`Command ${applied + 1} failed after ${applied} applied command(s)${patch ? ' and the PATCH update' : ''}. ${error.message}`)
        }
      }
      return response.payload.data
    }
    case 'designs render': {
      const polling = waitOptions(flags)
      const { data: initial } = await post(designPath + '/renders', {
        format: choice(flags.format ?? 'png', 'format', ['png', 'jpeg', 'webp', 'pdf', 'svg']),
        scale: integer(flags.scale, 'scale', 1, 3),
        quality: integer(flags.quality, 'quality', 1, 100),
        transparent: flags.transparent,
      })
      const job = await client.renderStatus(initial.id, polling, initial)
      if (flags.out) await client.download(job.id, flags.out)
      return flags.out ? { ...job, out: flags.out } : job
    }
    case 'renders status': return client.renderStatus(id, waitOptions(flags))
    case 'renders download':
      if (!flags.out) throw new Error('Supply --out <path> to save the render artifact.')
      await client.download(id, flags.out)
      return { render_id: id, out: flags.out }
    case 'designs share': return share()
    case 'designs handoff': {
      if (!flags['create-share'] && (flags.scope !== undefined || flags['expires-at'] !== undefined)) {
        throw new Error('Use --create-share to set a share scope or expiry.')
      }
      const design = await get(designPath)
      if (!design.studio_url) throw new Error('Pixora did not return studio_url. Check the server version.')
      return {
        design_id: design.id, title: design.title, studio_url: design.studio_url,
        updated_at: design.updated_at, ...(flags['create-share'] ? { share_url: (await share()).url } : {}),
      }
    }
  }
}

async function main() {
  const { flags, positionals } = parseArgs(process.argv.slice(2))
  const [group, action, id, ...extra] = positionals
  const command = `${group} ${action}`
  const spec = Object.hasOwn(commands, command) ? commands[command] : undefined
  if (flags.help) {
    console.log(usage(spec ? command : undefined))
    return
  }
  if (!spec || extra.length || Boolean(spec.args) !== Boolean(id)) {
    throw new Error(spec ? `Usage: ${usage(command)}` : 'Choose a command. Run pixora --help for usage.')
  }
  for (const flag of Object.keys(flags)) {
    if (!globalFlags.includes(flag) && !spec.flags.includes(flag)) throw new Error(`--${flag} is not valid for ${command}.`)
    if (flags[flag] === '') throw new Error(`--${flag} requires a non-empty value.`)
  }
  const token = flags.token ?? process.env.PIXORA_TOKEN
  if (!token && command !== 'templates list') throw new Error('Set PIXORA_TOKEN or --token. Create a token in Studio under API & CLI.')
  const client = createClient(flags.url ?? process.env.PIXORA_URL ?? 'https://pixora.untasked.run', token)
  const output = await execute(client, command, id, flags)
  console.log(JSON.stringify(output, null, flags.json ? 0 : 2))
}

main().catch(error => {
  const secrets = [process.env.PIXORA_TOKEN]
  for (const [index, arg] of process.argv.entries()) {
    if (arg === '--token') secrets.push(process.argv[index + 1])
    if (arg.startsWith('--token=')) secrets.push(arg.slice('--token='.length))
  }
  let message = error.message
  for (const secret of secrets.filter(Boolean)) message = message.replaceAll(secret, '[redacted]')
  console.error('pixora: ' + message)
  process.exitCode = 1
})
