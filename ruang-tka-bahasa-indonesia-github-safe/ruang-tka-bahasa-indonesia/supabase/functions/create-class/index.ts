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
    if (authError || !auth.user) return jsonResponse({ error: 'Autentikasi diperlukan.' }, 401)
    const admin = createClient(url, service)
    const { data: profile } = await admin.from('profiles').select('role').eq('id', auth.user.id).single()
    if (!profile || !['teacher', 'admin'].includes(profile.role)) return jsonResponse({ error: 'Hanya guru yang dapat membuat kelas.' }, 403)
    const body = await req.json()
    const name = String(body.name ?? '').trim()
    const grade = Number(body.grade ?? 6)
    const code = String(body.access_code ?? '').trim().toUpperCase()
    if (!name || name.length > 50 || grade !== 6 || !/^[A-Z0-9]{8,12}$/.test(code)) return jsonResponse({ error: 'Nama kelas, tingkat 6, atau kode akses tidak valid. Kode harus 8–12 karakter alfanumerik.' }, 400)
    const hash = await sha256(code)
    const { data: klass, error } = await admin.from('classes').insert({ name, grade, created_by: auth.user.id }).select('id,name,grade').single()
    if (error || !klass) return jsonResponse({ error: error?.message ?? 'Tidak dapat membuat kelas.' }, 400)
    const { error: codeError } = await admin.from('class_access_codes').insert({ class_id: klass.id, access_code_hash: hash })
    if (codeError) { await admin.from('classes').delete().eq('id', klass.id); return jsonResponse({ error: codeError.message }, 400) }
    const { error: assignmentError } = await admin.from('teacher_class_assignments').insert({ teacher_id: auth.user.id, class_id: klass.id })
    if (assignmentError) { await admin.from('classes').delete().eq('id', klass.id); return jsonResponse({ error: assignmentError.message }, 400) }
    return jsonResponse({ class: klass, access_code: code })
  } catch (error) { return jsonResponse({ error: error instanceof Error ? error.message : 'Kesalahan server.' }, 500) }
})
