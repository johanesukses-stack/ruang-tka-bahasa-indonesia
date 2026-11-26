import { serve } from 'https://deno.land/std@0.224.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { corsHeaders, jsonResponse } from '../_shared/cors.ts'

function exactArray(a: unknown, b: unknown) {
  if (!Array.isArray(a) || !Array.isArray(b)) return false
  return [...a].map(String).sort().join('|') === [...b].map(String).sort().join('|')
}
function checkAnswer(type: string, answer: any, correct: any) {
  if (type === 'single') return typeof answer === 'string' && Array.isArray(correct) && correct.length === 1 && answer === correct[0]
  if (type === 'mcma') return exactArray(answer, correct)
  if (type === 'category') {
    if (!answer || typeof answer !== 'object' || Array.isArray(answer) || !correct || typeof correct !== 'object' || Array.isArray(correct)) return false
    const keys = Object.keys(correct)
    return keys.length === Object.keys(answer).length && keys.every(k => answer[k] === correct[k])
  }
  return false
}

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
    const body = await req.json()
    const sessionId = String(body.session_id ?? '')
    const answers = body.answers ?? {}
    const evidence = body.evidence ?? {}
    const reasoning = body.reasoning ?? {}
    if (!sessionId || typeof answers !== 'object' || Array.isArray(answers)) return jsonResponse({ error: 'Data jawaban tidak valid.' }, 400)
    const { data: session, error: sessionError } = await admin.from('exam_sessions').select('id,student_id,class_id,question_ids,status,started_at,total_questions').eq('id', sessionId).single()
    if (sessionError || !session) return jsonResponse({ error: 'Sesi ujian tidak ditemukan.' }, 404)
    const { data: student } = await admin.from('students').select('id,user_id,full_name').eq('id', session.student_id).single()
    if (!student || student.user_id !== auth.user.id) return jsonResponse({ error: 'Anda tidak berhak mengumpulkan sesi ini.' }, 403)
    if (session.status !== 'in_progress') return jsonResponse({ error: 'Sesi ini sudah dikumpulkan atau tidak aktif.' }, 409)
    if (!Array.isArray(session.question_ids) || session.question_ids.length !== 30 || new Set(session.question_ids).size !== 30 || session.total_questions !== 30) return jsonResponse({ error: 'Komposisi sesi tidak valid.' }, 400)
    const serverElapsed = Math.max(0, Math.floor((Date.now() - new Date(session.started_at).getTime()) / 1000))
    if (serverElapsed > 90 * 60 + 300) {
      await admin.from('exam_sessions').update({ status: 'expired', submitted_at: new Date().toISOString(), duration_seconds: 90 * 60 }).eq('id', sessionId)
      return jsonResponse({ error: 'Waktu simulasi 90 menit telah berakhir.' }, 409)
    }
    const ids: string[] = session.question_ids
    const [{ data: questions, error: qError }, { data: keys, error: kError }] = await Promise.all([
      admin.from('question_bank').select('id,competency,question_type,options,category_labels,rows,stimulus_title,prompt').in('id', ids),
      admin.from('question_answer_keys').select('question_id,correct,explanation').in('question_id', ids)
    ])
    if (qError || kError || !questions || !keys || questions.length !== 30 || keys.length !== 30) return jsonResponse({ error: 'Bank soal atau kunci jawaban belum lengkap.' }, 500)
    const expected = { single: {1:3,2:3,3:2,4:2}, mcma: {1:3,2:2,3:3,4:2}, category: {1:2,2:3,3:2,4:3} } as const
    const distribution: Record<string, Record<string, number>> = { single: {'1':0,'2':0,'3':0,'4':0}, mcma: {'1':0,'2':0,'3':0,'4':0}, category: {'1':0,'2':0,'3':0,'4':0} }
    for (const q of questions) {
      if (!distribution[q.question_type]) return jsonResponse({ error: 'Jenis soal tidak valid.' }, 400)
      distribution[q.question_type][String(q.competency)]++
    }
    for (const type of ['single','mcma','category'] as const) for (const competency of [1,2,3,4] as const) {
      if (distribution[type][String(competency)] !== expected[type][competency]) return jsonResponse({ error: 'Distribusi soal sesi tidak sesuai aturan simulasi.' }, 400)
    }
    const keyMap = new Map(keys.map(k => [k.question_id, k]))
    const questionMap = new Map(questions.map(q => [q.id, q]))
    const competencyBreakdown: Record<string, { correct: number; total: number }> = { '1': { correct: 0, total: 0 }, '2': { correct: 0, total: 0 }, '3': { correct: 0, total: 0 }, '4': { correct: 0, total: 0 } }
    const typeBreakdown: Record<string, { correct: number; total: number }> = { single: { correct: 0, total: 0 }, mcma: { correct: 0, total: 0 }, category: { correct: 0, total: 0 } }
    const feedback: Record<string, unknown> = {}
    const answerRows = []
    let correctCount = 0
    for (const id of ids) {
      const q = questionMap.get(id)!
      const key = keyMap.get(id)!
      const answer = Object.prototype.hasOwnProperty.call(answers, id) ? answers[id] : null
      const correct = checkAnswer(q.question_type, answer, key.correct)
      competencyBreakdown[String(q.competency)].total++
      typeBreakdown[q.question_type].total++
      if (correct) {
        correctCount++
        competencyBreakdown[String(q.competency)].correct++
        typeBreakdown[q.question_type].correct++
      }
      answerRows.push({ session_id: sessionId, question_id: id, answer, evidence: String(evidence[id] ?? '').slice(0, 2000), reasoning: String(reasoning[id] ?? '').slice(0, 2000), is_correct: correct })
      feedback[id] = { correct, correctAnswer: key.correct, explanation: key.explanation }
    }
    const score = Math.round(correctCount / 30 * 100)
    const durationSeconds = Math.min(90 * 60, serverElapsed)
    const { data: resultId, error: persistError } = await admin.rpc('persist_exam_submission', {
      p_session_id: sessionId,
      p_answer_rows: answerRows.map(row => ({ question_id: row.question_id, answer: row.answer, evidence: row.evidence, reasoning: row.reasoning, is_correct: row.is_correct })),
      p_duration_seconds: durationSeconds,
      p_score: score,
      p_correct_count: correctCount,
      p_competency_breakdown: competencyBreakdown,
      p_type_breakdown: typeBreakdown
    })
    if (persistError || !resultId) return jsonResponse({ error: persistError?.message ?? 'Hasil tidak dapat disimpan.' }, 500)
    const { data: klass } = await admin.from('classes').select('name').eq('id', session.class_id).single()
    const { data: evaluation, error: evaluationError } = await admin.from('evaluation_results').select('id,score,correct_count,total_questions,created_at,competency_breakdown,type_breakdown,student_id,class_id,exam_session_id').eq('id', resultId).single()
    if (evaluationError || !evaluation) return jsonResponse({ error: evaluationError?.message ?? 'Hasil evaluasi tidak ditemukan.' }, 500)
    return jsonResponse({
      result: { id: evaluation.id, date: evaluation.created_at, studentName: student.full_name, className: klass?.name ?? 'Kelas', score, correctCount, total: 30, durationSeconds, competencyScores: competencyBreakdown, typeScores: typeBreakdown },
      feedback
    })
  } catch (error) { return jsonResponse({ error: error instanceof Error ? error.message : 'Kesalahan server.' }, 500) }
})
