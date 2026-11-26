import rawQuestions from '../data/questions.json'
import type { AnswerValue, AttemptResult, Question, QuestionType } from '../types'

export const QUESTION_BANK = rawQuestions as Question[]
export const COMPETENCY_NAMES: Record<number, string> = {
  1: 'Kosakata umum dan khusus',
  2: 'Identifikasi objek dalam teks',
  3: 'Ikhtisar dan bagan',
  4: 'Informasi tersurat'
}
export const TYPE_NAMES: Record<QuestionType, string> = {
  single: 'Pilihan ganda sederhana',
  mcma: 'Pilihan ganda kompleks (MCMA)',
  category: 'Pilihan ganda kompleks (kategori)'
}

const quotas: Record<QuestionType, Record<number, number>> = {
  single: { 1: 3, 2: 3, 3: 2, 4: 2 },
  mcma: { 1: 3, 2: 2, 3: 3, 4: 2 },
  category: { 1: 2, 2: 3, 3: 2, 4: 3 }
}

function shuffle<T>(items: T[]): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

export function createExamSet(bank: Question[] = QUESTION_BANK): Question[] {
  const chosen: Question[] = []
  const seen = new Set<string>()
  ;(['single', 'mcma', 'category'] as QuestionType[]).forEach(type => {
    for (let competency = 1; competency <= 4; competency++) {
      const pool = bank.filter(q => q.type === type && q.competency === competency)
      const count = quotas[type][competency]
      if (pool.length < count) throw new Error(`Bank soal ${type}, kompetensi ${competency} kurang dari ${count}.`)
      shuffle(pool).slice(0, count).forEach(q => {
        if (seen.has(q.id)) throw new Error(`Soal duplikat ditemukan: ${q.id}`)
        seen.add(q.id)
        const copy: Question = { ...q }
        if (copy.options) copy.options = shuffle(copy.options)
        if (copy.categoryLabels) copy.categoryLabels = shuffle(copy.categoryLabels)
        chosen.push(copy)
      })
    }
  })
  return shuffle(chosen)
}

export function isAnswerCorrect(question: Question, answer: AnswerValue | undefined): boolean {
  if (answer === undefined || answer === null) return false
  if (question.type === 'single') return typeof answer === 'string' && Array.isArray(question.correct) && question.correct.length === 1 && answer === question.correct[0]
  if (question.type === 'mcma') {
    if (!Array.isArray(answer) || !Array.isArray(question.correct)) return false
    return [...answer].sort().join('|') === [...question.correct].sort().join('|')
  }
  if (typeof answer !== 'object' || Array.isArray(answer) || !question.correct || Array.isArray(question.correct)) return false
  const expected = question.correct as Record<string, string>
  const submitted = answer as Record<string, string>
  const keys = Object.keys(expected)
  return keys.length === Object.keys(submitted).length && keys.every(key => expected[key] === submitted[key])
}

export function calculateResult(
  questions: Question[], answers: Record<string, AnswerValue>, studentName: string, className: string,
  durationSeconds: number, sessionId?: string
): AttemptResult {
  let correctCount = 0
  const competencyScores: AttemptResult['competencyScores'] = {
    1: { correct: 0, total: 0 }, 2: { correct: 0, total: 0 }, 3: { correct: 0, total: 0 }, 4: { correct: 0, total: 0 }
  }
  const typeScores: AttemptResult['typeScores'] = {
    single: { correct: 0, total: 0 }, mcma: { correct: 0, total: 0 }, category: { correct: 0, total: 0 }
  }
  for (const question of questions) {
    const good = isAnswerCorrect(question, answers[question.id])
    competencyScores[question.competency].total++
    typeScores[question.type].total++
    if (good) {
      correctCount++
      competencyScores[question.competency].correct++
      typeScores[question.type].correct++
    }
  }
  return {
    id: sessionId ?? `local-${Date.now()}`,
    date: new Date().toISOString(), studentName, className,
    score: Math.round(correctCount / questions.length * 100), correctCount,
    total: questions.length, durationSeconds, competencyScores, typeScores
  }
}

const HISTORY_KEY = 'ruang-tka-history-v1'
export function saveLocalResult(result: AttemptResult) {
  const history = getLocalHistory()
  localStorage.setItem(HISTORY_KEY, JSON.stringify([result, ...history].slice(0, 50)))
}
export function getLocalHistory(): AttemptResult[] {
  try { return JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]') as AttemptResult[] } catch { return [] }
}

export function shuffleQuestionPresentation(question: Question): Question {
  const copy = { ...question }
  if (copy.options) copy.options = shuffle(copy.options)
  if (copy.categoryLabels) copy.categoryLabels = shuffle(copy.categoryLabels)
  return copy
}

export async function loadQuestionsForMode(): Promise<{ questions: Question[]; demo: boolean }> {
  const demo = import.meta.env.VITE_DEMO_MODE === 'true'
  if (demo) {
    const response = await fetch(`${import.meta.env.BASE_URL}demo-data/questions-with-keys.json`, { cache: 'no-store' })
    if (!response.ok) throw new Error('Data demonstrasi belum disiapkan. Jalankan npm run dev:demo dari paket proyek lengkap.')
    const full = await response.json() as Question[]
    return { questions: full, demo: true }
  }
  const { supabase, supabaseConfigured } = await import('./supabase')
  if (!supabaseConfigured || !supabase) return { questions: QUESTION_BANK, demo: false }
  const { data, error } = await supabase.from('question_bank').select('*').eq('is_active', true)
  if (error) throw error
  const questions = (data ?? []).map((row: any) => ({
    id: row.id,
    competency: row.competency,
    competencyTitle: row.competency_title,
    type: row.question_type,
    typeLabel: row.type_label,
    difficulty: row.difficulty,
    stimulusTitle: row.stimulus_title,
    stimulusType: row.stimulus_type,
    stimulus: row.stimulus,
    prompt: row.prompt,
    options: row.options ?? undefined,
    categoryLabels: row.category_labels ?? undefined,
    rows: row.rows ?? undefined
  })) as Question[]
  return { questions, demo: false }
}

export function getSafeQuestions(): Omit<Question, 'correct' | 'explanation' | 'evidenceHint'>[] {
  return rawQuestions as Omit<Question, 'correct' | 'explanation' | 'evidenceHint'>[]
}
