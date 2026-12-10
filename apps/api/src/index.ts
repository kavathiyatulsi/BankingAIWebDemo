import dotenv from 'dotenv'
import { resolve } from 'node:path'
import { createApp } from './app.js'

dotenv.config({ path: resolve(process.cwd(), '../../.env') })

const port = Number(process.env.API_PORT || '3001')
const app = createApp()

app.listen(port, () => {
  console.log(`Simulated Banking API listening on http://localhost:${port}`)
})
