import { serve } from 'https://deno.land/std@0.224.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { corsHeaders, jsonResponse } from '../_shared/cors.ts'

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
    if (!profile || !['teacher', 'admin'].includes(profile.role)) return jsonResponse({ error: 'Hanya guru yang dapat membuat akun siswa.' }, 403)
    const body = await req.json()
    const classId = String(body.class_id ?? '')
    const fullName = String(body.full_name ?? '').trim()
    const nisn = String(body.nisn ?? '').replace(/\s/g, '')
    const password = String(body.password ?? '')
    if (!classId || fullName.length < 3 || fullName.length > 100 || !/^\d{8,20}$/.test(nisn) || password.length < 8) return jsonResponse({ error: 'Periksa nama, NISN (8–20 digit), dan kata sandi minimal 8 karakter.' }, 400)
    const { data: assignment } = await admin.from('teacher_class_assignments').select('id').eq('teacher_id', auth.user.id).eq('class_id', classId).maybeSingle()
    if (!assignment && profile.role !== 'admin') return jsonResponse({ error: 'Anda tidak ditugaskan pada kelas ini.' }, 403)
    const email = `${nisn}@students.ruangtka.example`.toLowerCase()
    const { data: created, error: createError } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: fullName, role: 'student' } })
    if (createError || !created.user) return jsonResponse({ error: createError?.message ?? 'Tidak dapat membuat pengguna.' }, 400)
    const userId = created.user.id
    const { error: profileError } = await admin.from('profiles').insert({ id: userId, full_name: fullName, role: 'student' })
    if (profileError) { await admin.auth.admin.deleteUser(userId); return jsonResponse({ error: profileError.message }, 400) }
    const { data: student, error: studentError } = await admin.from('students').insert({ user_id: userId, full_name: fullName, nisn, class_id: classId }).select('id').single()
    if (studentError) { await admin.auth.admin.deleteUser(userId); return jsonResponse({ error: studentError.message }, 400) }
    await admin.from('class_memberships').insert({ class_id: classId, student_id: student.id })
    return jsonResponse({ student_id: student.id, login_nisn: nisn, message: 'Akun siswa berhasil dibuat.' })
  } catch (error) { return jsonResponse({ error: error instanceof Error ? error.message : 'Kesalahan server.' }, 500) }
})
