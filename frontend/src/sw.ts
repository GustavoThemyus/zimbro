/// Service worker: offline shell (precache) + Web Push for the daily closing reminder.
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching'
import { NavigationRoute, registerRoute } from 'workbox-routing'

// Minimal typings: the DOM lib (used by the app) has no ServiceWorkerGlobalScope.
interface PushPayload { title?: string; body?: string; url?: string }
interface SwScope {
  __WB_MANIFEST: Array<string | { url: string; revision: string | null }>
  skipWaiting(): Promise<void>
  clients: { claim(): Promise<void>; matchAll(o: object): Promise<Array<{ url: string; focus(): Promise<unknown>; navigate?(u: string): Promise<unknown> }>>; openWindow(u: string): Promise<unknown> }
  registration: { showNotification(title: string, o: object): Promise<void> }
  addEventListener(type: string, fn: (e: never) => void): void
}
declare const self: SwScope // shadows the DOM global; the build tool injects the precache list into self.__WB_MANIFEST
const sw = self

cleanupOutdatedCaches()
precacheAndRoute(self.__WB_MANIFEST)
registerRoute(new NavigationRoute(createHandlerBoundToURL('/index.html'), { denylist: [/^\/api/, /^\/internal/] }))

sw.addEventListener('install', () => { void sw.skipWaiting() })
sw.addEventListener('activate', ((e: { waitUntil(p: Promise<unknown>): void }) => { e.waitUntil(sw.clients.claim()) }) as (e: never) => void)

sw.addEventListener('push', ((e: { data?: { json(): PushPayload }; waitUntil(p: Promise<unknown>): void }) => {
  let data: PushPayload = {}
  try { data = e.data?.json() ?? {} } catch { /* empty payload */ }
  e.waitUntil(sw.registration.showNotification(data.title ?? 'Zimbro', {
    body: data.body ?? '', icon: '/brand/icon-dark-192.png', badge: '/brand/icon-dark-192.png', tag: 'closing', data: { url: data.url ?? '/' },
  }))
}) as (e: never) => void)

sw.addEventListener('notificationclick', ((e: { notification: { close(): void; data?: { url?: string } }; waitUntil(p: Promise<unknown>): void }) => {
  e.notification.close()
  const url = e.notification.data?.url ?? '/'
  e.waitUntil((async () => {
    const open = await sw.clients.matchAll({ type: 'window', includeUncontrolled: true })
    const existing = open[0]
    if (existing) { await existing.focus(); await existing.navigate?.(url) } else await sw.clients.openWindow(url)
  })())
}) as (e: never) => void)
