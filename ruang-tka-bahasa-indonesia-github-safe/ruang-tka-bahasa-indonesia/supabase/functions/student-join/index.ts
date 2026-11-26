import { serve } from 'https://deno.land/std@0.224.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { corsHeaders, jsonResponse, sha256 } from '../_shared/cors.ts'

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  try {
    const authHeader = req.headers.get('Authorization') ?? ''
    const url = Deno.env.get('SUPABASE_URL')!
    const anon = Deno.env.get('SUPABASE_ANON_KEY')!
    const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const caller = createClient(url, anon, { global: { headers: { Authorization: authHeader } } })
    const { data: auth, error: authError } = await caller.auth.getUser()
    if (authError || !auth.user) return jsonResponse({ error: 'Masuk ke akun siswa terlebih dahulu.' }, 401)
    const admin = createClient(url, service)
    const { data: student } = await admin.from('students').select('id,class_id').eq('user_id', auth.user.id).single()
    if (!student) return jsonResponse({ error: 'Profil siswa belum dibuat oleh guru.' }, 404)
    const body = await req.json()
    const accessCode = String(body.access_code ?? '').trim().toUpperCase()
    if (!accessCode) return jsonResponse({ error: 'Kode kelas wajib diisi.' }, 400)
    const hash = await sha256(accessCode)
    const { data: codeRow } = await admin.from('class_access_codes').select('class_id').eq('access_code_hash', hash).maybeSingle()
    if (!codeRow || codeRow.class_id !== student.class_id) return jsonResponse({ error: 'Kode kelas tidak cocok dengan kelas yang ditetapkan untuk akun ini.' }, 403)
    const { data: klass } = await admin.from('classes').select('id,name').eq('id', codeRow.class_id).eq('is_active', true).maybeSingle()
    if (!klass) return jsonResponse({ error: 'Kelas tidak aktif atau tidak ditemukan.' }, 403)
    const { error } = await admin.from('class_memberships').upsert({ class_id: klass.id, student_id: student.id }, { onConflict: 'class_id,student_id' })
    if (error) return jsonResponse({ error: error.message }, 400)
    return jsonResponse({ joined: true, class_name: klass.name })
  } catch (error) { return jsonResponse({ error: error instanceof Error ? error.message : 'Kesalahan server.' }, 500) }
})
