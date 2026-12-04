import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// Designs are also written to this file, so they survive a browser that forgets its storage
// (like a preview pane that is reset), a different port, or a different browser.
const DIR = path.dirname(fileURLToPath(import.meta.url))
const FILE = path.join(DIR, 'saved-designs.json')

function saveToFile() {
  return {
    name: 'kd-save-to-file',
    configureServer(server) {
      server.middlewares.use('/api/storage', (req, res) => {
        res.setHeader('Content-Type', 'application/json')
        if (req.method === 'GET') {
          res.end(fs.existsSync(FILE) ? fs.readFileSync(FILE, 'utf8') : '{}')
          return
        }
        if (req.method === 'POST') {
          let body = ''
          req.on('data', (c) => { body += c })
          req.on('end', () => {
            try {
              const data = JSON.parse(body)
              if (!data || !Array.isArray(data.designs) || !data.savedAt) throw new Error('not a designs file')
              // keep the previous copy, then replace the file in one step so a crash can't leave half a file
              if (fs.existsSync(FILE)) fs.copyFileSync(FILE, FILE.replace(/\.json$/, '.previous.json'))
              fs.writeFileSync(FILE + '.tmp', JSON.stringify(data))
              fs.renameSync(FILE + '.tmp', FILE)
              res.end('{"ok":true}')
            } catch (e) {
              res.statusCode = 400
              res.end(JSON.stringify({ ok: false, error: String(e.message || e) }))
            }
          })
          return
        }
        res.statusCode = 405
        res.end('{}')
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), saveToFile()],
  // writing the save file must not trigger a page reload
  server: { watch: { ignored: ['**/saved-designs*.json', '**/saved-designs.json.tmp'] } },
})
