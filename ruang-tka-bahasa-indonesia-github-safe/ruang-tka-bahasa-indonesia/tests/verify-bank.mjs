import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const ts = require('typescript')
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const questions = JSON.parse(fs.readFileSync(path.join(root, 'src/data/questions.json'), 'utf8'))
const types = ['single', 'mcma', 'category']
const assert = (condition, message) => { if (!condition) throw new Error(message) }

assert(questions.length === 60, `Jumlah bank soal harus 60, ditemukan ${questions.length}`)
assert(new Set(questions.map(q => q.id)).size === 60, 'ID soal harus unik')
for (const q of questions) {
  assert(q.stimulus?.trim() && q.prompt?.trim(), `${q.id}: stimulus dan pertanyaan wajib diisi`)
  assert(q.competency >= 1 && q.competency <= 4, `${q.id}: kompetensi tidak valid`)
  assert(['Mudah', 'Sedang', 'Sulit'].includes(q.difficulty), `${q.id}: tingkat kesulitan tidak valid`)
  assert(!Object.hasOwn(q, 'correct') && !Object.hasOwn(q, 'explanation'), `${q.id}: kunci/pembahasan tidak boleh masuk bank publik`)
  if (q.type === 'single' || q.type === 'mcma') assert(Array.isArray(q.options) && q.options.length >= 3, `${q.id}: pilihan jawaban tidak lengkap`)
  if (q.type === 'category') assert(Array.isArray(q.categoryLabels) && Array.isArray(q.rows) && q.rows.length >= 3, `${q.id}: kategori/baris tidak lengkap`)
}
for (const type of types) {
  const count = questions.filter(q => q.type === type).length
  assert(count === 20, `Tipe ${type} harus 20 soal, ditemukan ${count}`)
}
for (let competency = 1; competency <= 4; competency++) {
  const subset = questions.filter(q => q.competency === competency)
  assert(subset.length === 15, `Kompetensi ${competency} harus 15 soal`)
  for (const type of types) assert(subset.filter(q => q.type === type).length === 5, `Kompetensi ${competency} harus memiliki 5 soal tipe ${type}`)
}

const quotas = { single: {1:3,2:3,3:2,4:2}, mcma: {1:3,2:2,3:3,4:2}, category: {1:2,2:3,3:2,4:3} }
function shuffle(items) {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}
for (let run = 0; run < 500; run++) {
  const selected = []
  for (const type of types) for (let comp = 1; comp <= 4; comp++) {
    const pool = questions.filter(q => q.type === type && q.competency === comp)
    selected.push(...shuffle(pool).slice(0, quotas[type][comp]))
  }
  assert(selected.length === 30, `Simulasi ${run}: jumlah bukan 30`)
  assert(new Set(selected.map(q => q.id)).size === 30, `Simulasi ${run}: ditemukan soal duplikat`)
  for (const type of types) assert(selected.filter(q => q.type === type).length === 10, `Simulasi ${run}: tipe ${type} bukan 10`)
  const c = [1,2,3,4].map(i => selected.filter(q => q.competency === i).length)
  assert(c.join(',') === '8,8,7,7', `Simulasi ${run}: distribusi kompetensi ${c.join(',')}`)
}

// Muat modul TypeScript untuk memeriksa materi lengkap serta validasi kunci privat.
const moduleSource = fs.readFileSync(path.join(root, 'src/data/modules.ts'), 'utf8')
const compiled = ts.transpileModule(moduleSource, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
const moduleExports = {}
new Function('exports', compiled)(moduleExports)
const modules = moduleExports.learningModules
assert(Array.isArray(modules) && modules.length === 4, 'Harus tersedia tepat empat modul materi')
for (const m of modules) {
  assert(m.objectives.length >= 4 && m.sections.length >= 4, `Modul ${m.id}: tujuan/bagian penjelasan kurang`)
  assert(m.dailyExample && m.table.headers.length >= 2 && m.table.rows.length >= 3, `Modul ${m.id}: contoh/tabel tidak lengkap`)
  assert(m.steps.length >= 4 && m.worked.stimulus && m.worked.reasoning, `Modul ${m.id}: langkah/contoh pembahasan tidak lengkap`)
  assert(m.mistakes.length >= 2 && m.practice.options.length >= 3 && m.summary.length >= 3 && m.reflection.length >= 2, `Modul ${m.id}: latihan/rangkuman/refleksi tidak lengkap`)
}
const migrationSql = fs.readFileSync(path.join(root, 'supabase/migrations/001_initial.sql'), 'utf8')
assert(migrationSql.includes('create table if not exists public.class_access_codes'), 'Hash kode akses harus berada pada tabel privat terpisah')
const classesTable = migrationSql.match(/create table if not exists public\.classes\s*\(([\s\S]*?)\n\);/)?.[1] ?? ''
assert(classesTable && !classesTable.includes('access_code_hash'), 'Hash kode akses tidak boleh tersimpan pada tabel classes yang dapat dibaca siswa')
assert(migrationSql.includes('public.is_student_member_for_class(class_id)'), 'Pembuatan sesi harus mensyaratkan keanggotaan kelas yang tervalidasi')
assert(migrationSql.includes('revoke all on public.class_access_codes from public, anon, authenticated'), 'Tabel hash kode kelas tidak boleh dapat dibaca client')
assert(migrationSql.includes('create or replace function public.save_student_answer_drafts'), 'Autosave harus menggunakan RPC terkontrol')
assert(migrationSql.includes('v_session.student_id <> public.current_student_id()') && migrationSql.includes('v_question_id = any(v_session.question_ids)'), 'RPC autosave harus memverifikasi pemilik sesi dan soal yang termasuk di dalam sesi')
assert(migrationSql.includes('revoke all on public.student_answers from public, anon, authenticated') && !/grant (insert|update).*public\.student_answers to authenticated/i.test(migrationSql), 'Browser tidak boleh memperoleh hak tulis langsung ke tabel jawaban')
assert(migrationSql.includes('grant execute on function public.save_student_answer_drafts(uuid,jsonb) to authenticated'), 'RPC autosave harus dapat dipanggil oleh akun siswa terautentikasi')
const seedSql = fs.readFileSync(path.join(root, 'supabase/seed.sql'), 'utf8')
assert(!seedSql.includes('Materi lengkap tersedia pada antarmuka'), 'Seed database tidak boleh berisi placeholder materi')
assert((seedSql.match(/insert into public\.learning_modules \(id,title,subtitle,competency,content\)/g) ?? []).length === 4, 'Seed SQL harus memuat empat modul materi')

const privatePath = path.join(root, 'supabase/private/questions-with-keys.private.json')
if (fs.existsSync(privatePath)) {
  const full = JSON.parse(fs.readFileSync(privatePath, 'utf8'))
  assert(full.length === 60, 'Private keyed question set must also contain 60')
  assert(new Set(full.map(q => q.id)).size === 60, 'ID private keyed questions must be unique')
  assert(full.every(q => q.explanation?.trim()), 'Setiap soal privat wajib memiliki pembahasan')
  const publicIds = new Set(questions.map(q => q.id))
  assert(full.every(q => publicIds.has(q.id)), 'ID kunci privat harus cocok dengan bank soal publik')
  for (const q of full) {
    if (q.type === 'single') assert(q.correct.length === 1 && q.options.some(o => o.id === q.correct[0]), `${q.id}: kunci PG tidak valid`)
    if (q.type === 'mcma') assert(q.correct.length >= 2 && new Set(q.correct).size === q.correct.length && q.correct.every(id => q.options.some(o => o.id === id)), `${q.id}: kunci MCMA tidak valid`)
    if (q.type === 'category') assert(Object.keys(q.correct).length === q.rows.length && q.rows.every(r => q.categoryLabels.includes(q.correct[r.id])), `${q.id}: kunci kategori tidak valid`)
  }
  // Jalankan implementasi createExamSet yang benar-benar dipakai frontend, bukan simulasi algoritma pengganti.
  const examSource = fs.readFileSync(path.join(root, 'src/services/exam.ts'), 'utf8')
  const examCompiled = ts.transpileModule(examSource.replaceAll('import.meta.env.VITE_DEMO_MODE', 'false').replaceAll('import.meta.env.BASE_URL', "''"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText
  const examExports = {}
  const fakeRequire = (specifier) => specifier === '../data/questions.json' ? { __esModule: true, default: questions } : {}
  new Function('exports', 'require', examCompiled)(examExports, fakeRequire)
  for (let run = 0; run < 500; run++) {
    const selected = examExports.createExamSet(full)
    assert(selected.length === 30 && new Set(selected.map(q => q.id)).size === 30, `Implementasi simulasi frontend: run ${run} tidak menghasilkan 30 soal unik`)
    for (const type of types) assert(selected.filter(q => q.type === type).length === 10, `Implementasi frontend: run ${run} tipe ${type} bukan 10`)
    const distribution = [1,2,3,4].map(c => selected.filter(q => q.competency === c).length)
    assert(distribution.join(',') === '8,8,7,7', `Implementasi frontend: run ${run} distribusi ${distribution}`)
    for (const q of selected) {
      const original = full.find(item => item.id === q.id)
      assert(JSON.stringify(q.correct) === JSON.stringify(original.correct), `${q.id}: kunci berubah akibat pengacakan`)
      if (q.options) assert(q.options.map(o => o.id).sort().join('|') === original.options.map(o => o.id).sort().join('|'), `${q.id}: ID opsi berubah akibat pengacakan`)
      const answer = q.type === 'single' ? q.correct[0] : q.correct
      assert(examExports.isAnswerCorrect(q, answer), `${q.id}: kunci tidak cocok setelah opsi diacak`)
    }
  }
  console.log('Validasi kunci privat: 60 soal memiliki pembahasan dan pemetaan kunci yang valid; 500 pemanggilan implementasi simulasi frontend lulus.')
} else {
  console.log('Kunci privat tidak tersedia pada checkout publik; pemeriksaan struktur bank tetap dilakukan.')
}
console.log('LULUS: bank 60 soal, 20 per tipe, 15 per kompetensi, 5 per kombinasi; empat modul lengkap; seed modul; dan 500 simulasi acak 30 soal (10/tipe, 8-8-7-7, tanpa duplikasi).')
