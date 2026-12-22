// Cloudflare Worker: forwards /api/* to the Spring Boot API so the app and the API share one address.
// That keeps the refresh cookie first-party, which Safari/iOS requires (it blocks cookies between different sites).
// Everything else is served from the static build (wrangler.jsonc: assets, single-page-app fallback).
// API_ORIGIN (e.g. https://zimbro-api.onrender.com) is set in wrangler.jsonc.

interface Env { API_ORIGIN?: string; ASSETS?: { fetch(request: Request): Promise<Response> } }

const json = (status: number, code: string, message: string) =>
  new Response(JSON.stringify({ code, message }), { status, headers: { 'Content-Type': 'application/json' } })

export const onRequest = async ({ request, env }: { request: Request; env: Env }): Promise<Response> => {
  const origin = (env.API_ORIGIN ?? '').trim().replace(/\/+$/, '')
  if (!/^https:\/\/[^/\s]+$/.test(origin)) return json(503, 'proxy_not_configured', 'API_ORIGIN is not set')
  const url = new URL(request.url)
  if (!url.pathname.startsWith('/api/')) return json(404, 'not_found', 'Not found')

  const headers = new Headers(request.headers)
  headers.delete('host')
  headers.delete('origin') // server-to-server call: CORS does not apply and must not reject it
  headers.delete('referer')
  const ip = request.headers.get('CF-Connecting-IP')
  if (ip) headers.set('X-Forwarded-For', ip) // lets the API rate-limit by the real client, not by Cloudflare
  headers.set('X-Forwarded-Proto', 'https')
  headers.set('X-Forwarded-Host', url.host)

  const hasBody = request.method !== 'GET' && request.method !== 'HEAD'
  const upstream = await fetch(origin + url.pathname + url.search, {
    method: request.method, headers, body: hasBody ? request.body : undefined, redirect: 'manual', duplex: 'half',
  } as RequestInit).catch(() => null)
  if (!upstream) return json(502, 'upstream_unreachable', 'The API did not answer')
  return new Response(upstream.body, upstream) // status, headers and every Set-Cookie pass through unchanged
}

export default {
  fetch: (request: Request, env: Env): Promise<Response> => {
    const { pathname } = new URL(request.url)
    if (!pathname.startsWith('/api/') && env.ASSETS) return env.ASSETS.fetch(request)
    return onRequest({ request, env })
  },
}
