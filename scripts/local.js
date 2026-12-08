// Runs the whole app on this machine with no accounts or secrets: `npm run local`.
// It serves the frontend and the api/ functions, keeps data in an embedded Postgres under
// .local-db/, and signs every request in as one demo user. For local use only.
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { PGlite } from '@electric-sql/pglite'
import { createServer as createViteServer } from 'vite'
import { setLocalDatabase } from '../api/_lib/db.js'
import { setLocalUser } from '../api/_lib/session.js'

const HOST = '127.0.0.1' // Never reachable from the network, since there is no sign-in.
const PORT = Number(process.env.PORT) || 3000
const root = fileURLToPath(new URL('..', import.meta.url))
const fromRoot = (path) => fileURLToPath(new URL(path, pathToFileURL(root)))

const database = new PGlite(fromRoot('.local-db'))
await database.exec(await readFile(fromRoot('db/schema.sql'), 'utf8'))

// The same tagged-template shape as the Neon client: sql`select ... ${value}`.
async function localSql(strings, ...values) {
  const text = strings.reduce((query, part, i) => `${query}$${i}${part}`)
  const result = await database.query(text, values)
  return result.rows
}
setLocalDatabase(localSql)

const [demoUser] = await localSql`
  insert into users (google_sub, email, name) values ('local-demo', 'demo@example.com', 'Demo User')
  on conflict (google_sub) do update set last_login_at = now()
  returning id, email, name, avatar_url`
setLocalUser(demoUser)

// Does for api/ what Vercel does: /api/x/y runs api/x/y.js with req.query, req.body and res.json.
async function runFunction(req, res, url) {
  res.status = (code) => {
    res.statusCode = code
    return res
  }
  res.json = (data) => {
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify(data))
  }

  const name = url.pathname.slice('/api/'.length)
  const file = fromRoot(`api/${name}.js`)
  if (!/^[a-z]+(\/[a-z]+)*$/.test(name) || !existsSync(file)) {
    res.status(404).json({ error: 'Not found' })
    return
  }

  let body = ''
  for await (const chunk of req) body += chunk
  try {
    req.body = body ? JSON.parse(body) : undefined
  } catch {
    res.status(400).json({ error: 'Invalid JSON' })
    return
  }
  req.query = Object.fromEntries(url.searchParams)

  const { default: handler } = await import(pathToFileURL(file).href)
  await handler(req, res)
}

const vite = await createViteServer({ root, server: { middlewareMode: true }, appType: 'spa' })

const server = createServer((req, res) => {
  const url = new URL(req.url, `http://${HOST}`)
  if (!url.pathname.startsWith('/api/')) {
    vite.middlewares(req, res)
    return
  }
  runFunction(req, res, url).catch((error) => {
    console.error(`${req.method} ${req.url} failed:`, error)
    res.statusCode = 500
    res.end()
  })
})

server.listen(PORT, HOST, () => {
  console.log(`\nTell is running at http://localhost:${PORT} (signed in as Demo User). Ctrl+C to stop.\n`)
})
