export type QuestionType = 'single' | 'mcma' | 'category'
export type AnswerValue = string | string[] | Record<string, string>
export interface Option { id: string; text: string }
export interface CategoryRow { id: string; text: string }
export interface Question {
  id: string
  competency: number
  competencyTitle: string
  type: QuestionType
  typeLabel: string
  difficulty: 'Mudah' | 'Sedang' | 'Sulit'
  stimulusTitle: string
  stimulusType: string
  stimulus: string
  prompt: string
  options?: Option[]
  categoryLabels?: string[]
  rows?: CategoryRow[]
  correct?: string[] | Record<string, string>
  explanation?: string
  evidenceHint: string
}
export interface StudentIdentity { name: string; nisn: string; className: string; classCode: string }
export interface AttemptResult {
  id: string
  date: string
  studentName: string
  className: string
  score: number
  correctCount: number
  total: number
  durationSeconds: number
  competencyScores: Record<number, { correct: number; total: number }>
  typeScores: Record<QuestionType, { correct: number; total: number }>
}
export interface ModulePractice { question: string; options: string[]; answer: number; explanation: string }
export interface LearningModule {
  id: number; title: string; subtitle: string; competency: string; intro: string
  objectives: string[]; sections: { heading: string; body: string; bullets?: string[] }[]
  dailyExample: string; table: { headers: string[]; rows: string[][] }
  steps: string[]; worked: { stimulus: string; prompt: string; answer: string; reasoning: string }
  mistakes: { wrong: string; fix: string }[]; practice: ModulePractice
  summary: string[]; reflection: string[]
}
