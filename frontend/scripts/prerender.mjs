/**
 * Saves every public page as real HTML in dist/, after `vite build`.
 *
 * Without this, the server sends an empty page and React adds the text in the browser.
 * Many AI crawlers do not run JavaScript, so for them the shop would have no content.
 *
 * The pages hold the prices and stock of the moment they were built. React asks the API
 * for the current values as soon as it runs; run `npm run build` again to refresh the HTML.
 *
 * /products/x is saved as dist/products/x.html. `vite preview` finds that by itself; a
 * production server needs the same rule, for example `try_files $uri $uri.html /index.html`.
 */
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'
import { pathToFileURL } from 'node:url'
import { build, loadEnv } from 'vite'

const FRONTEND = path.resolve(import.meta.dirname, '..')
const DIST = path.join(FRONTEND, 'dist')
const SERVER = path.join(FRONTEND, 'node_modules', '.prerender')
const env = loadEnv('production', FRONTEND, 'VITE_')
const siteUrl = env.VITE_SITE_URL?.replace(/\/$/, '')

const escape = (text) => text.replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char])
const replaceOnce = (html, from, to) => {
  if (html.split(from).length !== 2) throw new Error(`prerender: expected ${from} once in dist/index.html`)
  return html.replace(from, () => to)
}

if (env.VITE_API_BASE_URL && !/^https?:\/\//.test(env.VITE_API_BASE_URL)) {
  console.warn('prerender: SKIPPED. VITE_API_BASE_URL has no host, so the API cannot be read during a build.')
  process.exit(0)
}

await build({
  root: FRONTEND,
  logLevel: 'warn',
  build: { ssr: 'src/entry-server.tsx', outDir: SERVER, emptyOutDir: true, copyPublicDir: false },
})
const app = await import(pathToFileURL(path.join(SERVER, 'entry-server.js')).href)

/** The API allows a set number of requests a minute, so a large catalog has to wait for the next one. */
async function patiently(request) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await request()
    } catch (error) {
      if (!(error instanceof app.ApiError) || error.status !== 429 || attempt === 5) throw error
      console.log('prerender: the API asked for a pause, waiting 20 seconds')
      await new Promise((resolve) => setTimeout(resolve, 20_000))
    }
  }
}

let shared
try {
  shared = await patiently(() => app.loadShared())
} catch (error) {
  if (!(error instanceof app.ApiError) || error.status !== 0) throw error
  console.warn('\nprerender: SKIPPED, because the backend is not running. The site works, but crawlers')
  console.warn('           that do not run JavaScript see empty pages. Start the backend and build again.\n')
  process.exit(0)
}

const template = await readFile(path.join(DIST, 'index.html'), 'utf8')
const title = /<title>.*?<\/title>/s.exec(template)[0]
const description = /<meta name="description"[^>]*>/.exec(template)[0]

async function save(data) {
  const { html, meta } = await app.render(data)
  // React puts the preload hints it found first; they only help inside <head>.
  const hints = /^(?:<link [^>]*>)*/.exec(html)[0]
  const canonical = siteUrl ? `<link rel="canonical" href="${escape(siteUrl + data.path)}" />` : ''
  const json = JSON.stringify(data).replace(/</g, '\\u003c')
  // This file can also be sent for an address it was not made for: a filtered list, or, for
  // index.html, any page that is not saved. Then it is emptied before it is shown.
  const guard = `if(location.search||(location.pathname.replace(/\\/+$/,'')||'/')!==${JSON.stringify(data.path).replace(/</g, '\\u003c')})document.getElementById('root').textContent=''`

  let page = replaceOnce(template, title, `<title>${escape(meta.title)}</title>`)
  page = replaceOnce(page, description, `<meta name="description" content="${escape(meta.description)}" />${canonical}${hints}`)
  page = replaceOnce(
    page,
    '<div id="root"></div>',
    `<div id="root">${html.slice(hints.length)}</div><script>${guard}</script><script type="application/json" id="page-data">${json}</script>`,
  )
  const file = path.join(DIST, data.path === '/' ? 'index.html' : `${decodeURIComponent(data.path.slice(1))}.html`)
  await mkdir(path.dirname(file), { recursive: true })
  await writeFile(file, page)
}

const slugs = []
for (let page = 1, last = 1; page <= last; page += 1) {
  const list = await patiently(() => app.listProducts(page))
  last = list.meta?.last_page ?? 1
  slugs.push(...list.data.map((product) => product.slug))
}

await save(app.listPage('/', shared))
await save(app.listPage('/products', shared))
await save(app.plainPage('/about-us', shared))
await save(app.plainPage('/contacts', shared))
for (const slug of slugs) await save(await patiently(() => app.productPage(slug, shared)))

await rm(SERVER, { recursive: true, force: true })
console.log(`prerender: saved ${slugs.length + 4} pages with their text in dist/`)
