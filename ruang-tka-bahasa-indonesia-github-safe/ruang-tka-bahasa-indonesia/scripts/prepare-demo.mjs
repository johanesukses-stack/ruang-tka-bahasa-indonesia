import { copyFile, mkdir, access } from 'node:fs/promises'
import { constants } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const source = resolve(root, 'supabase/private/questions-with-keys.private.json')
const targetDir = resolve(root, 'public/demo-data')
const target = resolve(targetDir, 'questions-with-keys.json')

try {
  await access(source, constants.R_OK)
} catch {
  console.error('File bank soal privat tidak ditemukan. Gunakan paket proyek lengkap untuk mode demo.')
  process.exit(1)
}
await mkdir(targetDir, { recursive: true })
await copyFile(source, target)
console.log('Bank soal demo disalin ke public/demo-data. Folder ini diabaikan Git karena memuat kunci jawaban.')
