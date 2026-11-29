import { writeFile } from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'

export function createClient(baseUrl, token) {
  const base = new URL(baseUrl)
  if (!['http:', 'https:'].includes(base.protocol) || base.username || base.password || base.search || base.hash) {
    throw new Error('Use an HTTP(S) base URL without embedded credentials, query, or fragment.')
  }

  async function request(path, { method = 'GET', body, etag, binary = false, signal } = {}) {
    const headers = { Accept: binary ? '*/*' : 'application/json' }
    if (token) headers.Authorization = `Bearer ${token}`
    if (etag) headers['If-Match'] = etag
    if (body !== undefined) headers['Content-Type'] = 'application/json'
    let response
    try {
      response = await fetch(base.href.replace(/\/$/, '') + '/api/v1' + path, {
        method, headers, body: JSON.stringify(body), signal, redirect: 'manual',
      })
    } catch {
      if (signal?.aborted) throw signal.reason
      throw new Error(`Could not reach Pixora at ${base.origin}. Check --url or PIXORA_URL and your connection.`)
    }
    if (!response.ok) {
      const payload = await response.json().catch(() => null)
      const message = payload?.error?.message ?? payload?.message ?? response.statusText
      const guidance = response.status === 401 ? ' Set a valid PIXORA_TOKEN or --token.'
        : response.status >= 300 && response.status < 400 ? ' Set --url to the final Pixora origin.'
        : response.status === 412 ? ' Fetch the latest draft and review its revision before retrying.' : ''
      throw new Error(`HTTP ${response.status} ${method} ${path}: ${message || 'Request failed'}${guidance}`)
    }
    const payload = binary ? Buffer.from(await response.arrayBuffer()) : await response.json()
    return { payload, etag: response.headers.get('etag') }
  }

  async function download(id, out) {
    const { payload } = await request(`/renders/${encodeURIComponent(id)}/artifact`, { binary: true })
    await writeFile(out, payload)
  }

  async function renderStatus(id, { wait, interval, timeout }, initial) {
    const timedOut = new Error(`Render ${id} timed out after ${timeout} ms. Check it with renders status ${id}.`)
    const signal = wait ? AbortSignal.timeout(timeout) : undefined
    let job = initial
    while (true) {
      if (signal?.aborted) throw timedOut
      if (!job) {
        try {
          job = (await request(`/renders/${encodeURIComponent(id)}`, { signal })).payload.data
        } catch (error) {
          if (signal?.aborted) throw timedOut
          throw error
        }
      }
      if (job.status === 'failed') {
        throw new Error(`Render ${id} failed: ${job.error_message || job.error_code || 'check the render settings'}.`)
      }
      if (!wait || job.status === 'succeeded') return job
      await delay(interval, undefined, { signal }).catch(error => {
        if (signal.aborted) throw timedOut
        throw error
      })
      job = undefined
    }
  }

  return { request, download, renderStatus }
}
