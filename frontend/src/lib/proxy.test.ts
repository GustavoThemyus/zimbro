import { afterEach, describe, expect, it, vi } from 'vitest'
import { onRequest } from '../../worker/index'

const call = (url: string, init: RequestInit = {}, env: { API_ORIGIN?: string } = { API_ORIGIN: 'https://api.example.com/' }) =>
  onRequest({ request: new Request(url, init), env })

afterEach(() => vi.unstubAllGlobals())

describe('API proxy (worker)', () => {
  it('is not configured without API_ORIGIN', async () => {
    expect((await call('https://app.example.com/api/day', {}, {})).status).toBe(503)
    expect((await call('https://app.example.com/api/day', {}, { API_ORIGIN: 'http://insecure.example.com' })).status).toBe(503)
  })

  it('only forwards /api/', async () => {
    const f = vi.fn(); vi.stubGlobal('fetch', f)
    expect((await call('https://app.example.com/internal/tick', { method: 'POST' })).status).toBe(404)
    expect(f).not.toHaveBeenCalled()
  })

  it('rewrites the target, drops Origin and Host, adds the real client ip and keeps the body', async () => {
    const f = vi.fn().mockResolvedValue(new Response('{"ok":true}', { status: 201 })); vi.stubGlobal('fetch', f)
    const res = await call('https://app.example.com/api/finance/accounts?x=1', {
      method: 'POST', body: '{"a":1}', headers: { Origin: 'https://app.example.com', Authorization: 'Bearer t', 'CF-Connecting-IP': '203.0.113.9', 'Content-Type': 'application/json' },
    })
    expect(res.status).toBe(201)
    const [target, init] = f.mock.calls[0] as [string, RequestInit]
    expect(target).toBe('https://api.example.com/api/finance/accounts?x=1')
    const h = init.headers as Headers
    expect(h.get('origin')).toBeNull()
    expect(h.get('authorization')).toBe('Bearer t')
    expect(h.get('x-forwarded-for')).toBe('203.0.113.9')
    expect(init.method).toBe('POST')
    expect(init.body).not.toBeUndefined()
  })

  it('passes Set-Cookie through untouched and never sends a body on GET', async () => {
    const up = new Response('{}', { status: 200, headers: { 'Set-Cookie': 'zimbro_rt=abc; Path=/api/auth; HttpOnly; Secure; SameSite=Lax' } })
    const f = vi.fn().mockResolvedValue(up); vi.stubGlobal('fetch', f)
    const res = await call('https://app.example.com/api/auth/refresh')
    expect(res.headers.get('set-cookie')).toContain('zimbro_rt=abc')
    expect((f.mock.calls[0][1] as RequestInit).body).toBeUndefined()
  })

  it('answers 502 when the API is down', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('down')))
    expect((await call('https://app.example.com/api/day')).status).toBe(502)
  })
})

describe('worker entry', () => {
  it('serves non-API paths from the static assets', async () => {
    const { default: worker } = await import('../../worker/index')
    const assets = { fetch: vi.fn().mockResolvedValue(new Response('<html>')) }
    const res = await worker.fetch(new Request('https://app.example.com/financeiro'), { API_ORIGIN: 'https://api.example.com', ASSETS: assets })
    expect(await res.text()).toBe('<html>')
    expect(assets.fetch).toHaveBeenCalled()
  })
})
