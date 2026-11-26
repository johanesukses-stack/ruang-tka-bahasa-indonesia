import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import type { User } from '@supabase/supabase-js'
import { learningModules } from './data/modules'
import { COMPETENCY_NAMES, QUESTION_BANK, TYPE_NAMES, calculateResult, createExamSet, getLocalHistory, loadQuestionsForMode, saveLocalResult } from './services/exam'
import { signInStudent, supabase, supabaseConfigured } from './services/supabase'
import type { AnswerValue, AttemptResult, LearningModule, Question, QuestionType } from './types'
import './styles.css'

type Screen = 'home' | 'modules' | 'module' | 'exam' | 'result' | 'history' | 'teacher-login' | 'teacher'
type Feedback = { correct: boolean; correctAnswer?: unknown; explanation: string }
const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === 'true'
const CLASS_NAMES = ['6A', '6B']

function generateAccessCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // 32 karakter, tanpa huruf/angka yang mudah tertukar.
  const random = crypto.getRandomValues(new Uint8Array(8))
  return `RT${Array.from(random, value => alphabet[value % alphabet.length]).join('')}`
}

function App() {
  const [screen, setScreen] = useState<Screen>('home')
  const [moduleId, setModuleId] = useState(1)
  const [studentName, setStudentName] = useState('')
  const [nisn, setNisn] = useState('')
  const [className, setClassName] = useState('6A')
  const [classCode, setClassCode] = useState(DEMO_MODE ? 'DEMO6' : '')
  const [studentPassword, setStudentPassword] = useState('')
  const [studentUser, setStudentUser] = useState<User | null>(null)
  const [examQuestions, setExamQuestions] = useState<Question[]>([])
  const [answers, setAnswers] = useState<Record<string, AnswerValue>>({})
  const [evidence, setEvidence] = useState<Record<string, string>>({})
  const [reasoning, setReasoning] = useState<Record<string, string>>({})
  const [marked, setMarked] = useState<string[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [remaining, setRemaining] = useState(90 * 60)
  const [examStartedAt, setExamStartedAt] = useState<number | null>(null)
  const [examSessionId, setExamSessionId] = useState<string | null>(null)
  const [confirmSubmit, setConfirmSubmit] = useState(false)
  const [saving, setSaving] = useState(false)
  const [draftStatus, setDraftStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [toast, setToast] = useState('')
  const [result, setResult] = useState<AttemptResult | null>(null)
  const [feedback, setFeedback] = useState<Record<string, Feedback>>({})
  const [reflection, setReflection] = useState('')
  const [history, setHistory] = useState<AttemptResult[]>([])
  const [teacherUser, setTeacherUser] = useState<User | null>(null)

  const showToast = useCallback((message: string) => {
    setToast(message)
    window.setTimeout(() => setToast(''), 3800)
  }, [])

  useEffect(() => { setHistory(getLocalHistory()) }, [])

  useEffect(() => {
    if (!supabase) return
    const applyRole = async (user: User | null) => {
      if (!user) { setStudentUser(null); setTeacherUser(null); return }
      const { data: profile } = await supabase!.from('profiles').select('role').eq('id', user.id).maybeSingle()
      setStudentUser(profile?.role === 'student' ? user : null)
      setTeacherUser(profile && ['teacher', 'admin'].includes(profile.role) ? user : null)
    }
    supabase.auth.getSession().then(({ data }) => applyRole(data.session?.user ?? null))
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      // Defer profile lookup outside the auth callback to avoid blocking token refresh.
      window.setTimeout(() => { void applyRole(session?.user ?? null) }, 0)
    })
    return () => listener.subscription.unsubscribe()
  }, [])

  const activeModule = useMemo(() => learningModules.find(m => m.id === moduleId)!, [moduleId])
  const currentQuestion = examQuestions[currentIndex]
  const answeredCount = examQuestions.filter(q => {
    const a = answers[q.id]
    if (Array.isArray(a)) return a.length > 0
    if (a && typeof a === 'object') return Object.values(a).some(Boolean)
    return Boolean(a)
  }).length

  const openModule = (module: LearningModule) => { setModuleId(module.id); setScreen('module'); void updateModuleProgress(module.id, 'started') }

  const beginExam = async (identity: { name: string; nisn: string; className: string; code: string }) => {
    if (!identity.name.trim() || !identity.nisn.trim() || !identity.className) {
      showToast('Lengkapi nama, NISN, dan kelas terlebih dahulu.')
      return
    }
    let effectiveClassName = identity.className
    if (DEMO_MODE) {
      if (identity.code.trim().toUpperCase() !== 'DEMO6') {
        showToast('Kode kelas demo adalah DEMO6.')
        return
      }
    } else {
      if (!supabaseConfigured || !supabase) {
        showToast('Simulasi belum aktif. Hubungkan Supabase atau jalankan npm run dev:demo untuk mencoba secara lokal.')
        return
      }
      if (!studentUser) {
        showToast('Masuk menggunakan akun siswa terlebih dahulu.')
        return
      }
      const { data: joined, error: joinError } = await supabase.functions.invoke('student-join', { body: { access_code: identity.code } })
      if (joinError || joined?.error) {
        showToast(joinError?.message || joined?.error || 'Kode kelas tidak valid.')
        return
      }
      effectiveClassName = String(joined?.class_name || identity.className)
    }
    setStudentName(identity.name.trim())
    setNisn(identity.nisn.trim())
    setClassName(effectiveClassName)
    setSaving(true)
    try {
      const { questions, demo } = await loadQuestionsForMode()
      if (questions.length !== 60) throw new Error(`Bank soal yang tersedia berjumlah ${questions.length}, seharusnya 60.`)
      const selected = createExamSet(questions)
      if (selected.length !== 30) throw new Error('Simulasi gagal membentuk 30 soal.')
      if (!demo && supabase) {
        const { data: student, error: studentError } = await supabase.from('students').select('id,class_id').eq('user_id', studentUser!.id).single()
        if (studentError || !student) throw new Error('Profil siswa belum terhubung ke kelas. Hubungi guru. ' + (studentError?.message ?? ''))
        const { data: session, error: sessionError } = await supabase.from('exam_sessions').insert({
          student_id: student.id, class_id: student.class_id, session_type: 'simulation', total_questions: 30,
          question_ids: selected.map(q => q.id), started_at: new Date().toISOString(), status: 'in_progress'
        }).select('id').single()
        if (sessionError || !session) throw new Error(sessionError?.message || 'Gagal membuat sesi ujian.')
        setExamSessionId(session.id)
      } else {
        setExamSessionId(null)
      }
      setExamQuestions(selected)
      setAnswers({})
      setEvidence({})
      setReasoning({})
      setMarked([])
      setCurrentIndex(0)
      setRemaining(90 * 60)
      setExamStartedAt(Date.now())
      setFeedback({})
      setReflection('')
      setScreen('exam')
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Tidak dapat memulai simulasi.')
    } finally { setSaving(false) }
  }

  const loginStudent = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!nisn.trim() || !studentPassword) return showToast('Masukkan NISN dan kata sandi.')
    if (!supabase) return showToast('Supabase belum dikonfigurasi.')
    setSaving(true)
    try {
      const { data, error } = await signInStudent(nisn, studentPassword)
      if (error || !data.user) throw error || new Error('Login siswa gagal.')
      setStudentUser(data.user)
      const { data: student } = await supabase.from('students').select('full_name,class_id,classes(name)').eq('user_id', data.user.id).maybeSingle()
      if (student?.full_name) setStudentName(student.full_name)
      const joinedClass = (student as any)?.classes?.name
      if (joinedClass) setClassName(joinedClass)
      showToast('Berhasil masuk. Lengkapi kode kelas untuk mulai simulasi.')
    } catch (error) { showToast(error instanceof Error ? error.message : 'Login gagal.') }
    finally { setSaving(false) }
  }

  const submitExam = async () => {
    setConfirmSubmit(false)
    setSaving(true)
    try {
      const durationSeconds = examStartedAt ? Math.max(0, Math.round((Date.now() - examStartedAt) / 1000)) : 0
      if (DEMO_MODE) {
        const calculated = calculateResult(examQuestions, answers, studentName, className, durationSeconds)
        saveLocalResult(calculated)
        setHistory(getLocalHistory())
        const nextFeedback: Record<string, Feedback> = {}
        examQuestions.forEach(q => {
          const correct = q.type === 'single'
            ? answers[q.id] === (q.correct as string[])[0]
            : q.type === 'mcma'
              ? Array.isArray(answers[q.id]) && [...(answers[q.id] as string[])].sort().join('|') === [...(q.correct as string[])].sort().join('|')
              : Boolean(answers[q.id]) && Object.keys(q.correct as Record<string, string>).every(key => (answers[q.id] as Record<string, string>)[key] === (q.correct as Record<string, string>)[key])
          nextFeedback[q.id] = { correct, correctAnswer: q.correct, explanation: q.explanation ?? '' }
        })
        setFeedback(nextFeedback)
        setResult(calculated)
      } else {
        if (!supabase || !examSessionId) throw new Error('Sesi ujian daring tidak ditemukan.')
        const { data, error } = await supabase.functions.invoke('submit-attempt', {
          body: { session_id: examSessionId, answers, evidence, reasoning, duration_seconds: durationSeconds }
        })
        if (error || data?.error) throw new Error(error?.message || data?.error || 'Gagal mengirim jawaban.')
        const serverResult = data.result as AttemptResult
        setResult(serverResult)
        setFeedback(data.feedback ?? {})
      }
      setScreen('result')
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Terjadi kesalahan saat mengumpulkan jawaban.')
    } finally { setSaving(false) }
  }

  // Simpan jawaban/bukti/alasan secara otomatis ke database setelah jeda ketik singkat.
  // Kolom penilaian tidak dapat ditulis siswa; skor final tetap dihitung Edge Function.
  useEffect(() => {
    if (DEMO_MODE || screen !== 'exam' || !supabase || !examSessionId || saving) return
    const rows = examQuestions.filter(q => answers[q.id] !== undefined || Boolean(evidence[q.id]?.trim()) || Boolean(reasoning[q.id]?.trim())).map(q => ({
      session_id: examSessionId,
      question_id: q.id,
      answer: answers[q.id] ?? null,
      evidence: (evidence[q.id] ?? '').slice(0, 2000),
      reasoning: (reasoning[q.id] ?? '').slice(0, 2000)
    }))
    if (!rows.length) { setDraftStatus('idle'); return }
    setDraftStatus('saving')
    const timer = window.setTimeout(async () => {
      const { error } = await supabase.rpc('save_student_answer_drafts', {
        p_session_id: examSessionId,
        p_answer_rows: rows.map(({ question_id, answer, evidence: textEvidence, reasoning: textReasoning }) => ({ question_id, answer, evidence: textEvidence, reasoning: textReasoning }))
      })
      setDraftStatus(error ? 'error' : 'saved')
    }, 650)
    return () => window.clearTimeout(timer)
  }, [screen, examSessionId, examQuestions, answers, evidence, reasoning, saving])

  useEffect(() => {
    if (screen !== 'exam' || examQuestions.length === 0 || remaining <= 0) return
    const timer = window.setInterval(() => setRemaining(value => Math.max(0, value - 1)), 1000)
    return () => window.clearInterval(timer)
  }, [screen, examQuestions.length, remaining > 0])

  useEffect(() => {
    if (screen === 'exam' && remaining === 0 && !saving && !confirmSubmit) submitExam()
    // submit once when timer reaches zero
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remaining, screen])

  const updateModuleProgress = async (id: number, status: 'started' | 'completed') => {
    if (!supabase || !studentUser) return
    const { data: student } = await supabase.from('students').select('id').eq('user_id', studentUser.id).maybeSingle()
    if (!student) return
    await supabase.from('module_progress').upsert({ student_id: student.id, module_id: id, status, last_accessed_at: new Date().toISOString(), completed_at: status === 'completed' ? new Date().toISOString() : null }, { onConflict: 'student_id,module_id' })
  }

  const saveReflection = async () => {
    if (!result || !reflection.trim()) return showToast('Tuliskan refleksi singkat terlebih dahulu.')
    if (DEMO_MODE) {
      localStorage.setItem(`ruang-tka-reflection-${result.id}`, reflection)
      showToast('Refleksi tersimpan pada perangkat ini.')
    } else if (supabase) {
      const { error } = await supabase.from('evaluation_results').update({ reflection }).eq('id', result.id)
      if (error) return showToast(error.message)
      showToast('Refleksi tersimpan di database.')
    }
  }

  const logout = async () => {
    if (supabase) await supabase.auth.signOut()
    setStudentUser(null); setTeacherUser(null); setScreen('home')
    showToast('Anda telah keluar dari akun.')
  }

  const navigate = (target: Screen) => {
    if (target === 'history') setHistory(getLocalHistory())
    setScreen(target)
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <button className="brand" onClick={() => navigate('home')} aria-label="Kembali ke beranda">
          <span className="brand-mark">R</span><span><strong>RUANG TKA</strong><small>BAHASA INDONESIA · KELAS VI</small></span>
        </button>
        <nav className="main-nav" aria-label="Navigasi utama">
          <button className={screen === 'home' ? 'active' : ''} onClick={() => navigate('home')}>Beranda</button>
          <button className={screen === 'modules' || screen === 'module' ? 'active' : ''} onClick={() => navigate('modules')}>Materi</button>
          <button className={screen === 'history' ? 'active' : ''} onClick={() => navigate('history')}>Riwayat</button>
        </nav>
        <div className="top-actions">
          {DEMO_MODE && <span className="mode-pill">MODE DEMO</span>}
          {studentUser ? <button className="btn btn-quiet btn-small" onClick={logout}>Keluar</button> : <button className="btn btn-outline btn-small" onClick={() => navigate('teacher-login')}>Login Guru</button>}
          <button className="mobile-menu" onClick={() => navigate('modules')} aria-label="Buka materi">☰</button>
        </div>
      </header>

      {!DEMO_MODE && !supabaseConfigured && <div className="setup-alert"><strong>Mode pratinjau.</strong> Materi dan bank soal dapat dilihat. Untuk menyimpan nilai daring dan menjalankan simulasi, hubungkan Supabase sesuai README atau jalankan <code>npm run dev:demo</code> untuk mencoba mode lokal.</div>}

      <main className="main-content">
        {screen === 'home' && <HomePage onModules={() => navigate('modules')} onExam={() => document.getElementById('student-start')?.scrollIntoView({ behavior: 'smooth' })} onTeacher={() => navigate('teacher-login')} />}
        {screen === 'modules' && <ModulesPage onOpen={openModule} />}
        {screen === 'module' && <ModulePage module={activeModule} onBack={() => navigate('modules')} onProgress={status => updateModuleProgress(moduleId, status)} />}
        {screen === 'history' && <HistoryPage history={history} studentUser={studentUser} onRefresh={() => setHistory(getLocalHistory())} />}
        {screen === 'teacher-login' && <TeacherLogin onLoggedIn={user => { setTeacherUser(user); navigate('teacher') }} />}
        {screen === 'teacher' && teacherUser && <TeacherDashboard user={teacherUser} onLogout={logout} showToast={showToast} />}
        {screen === 'teacher' && !teacherUser && <TeacherLogin onLoggedIn={user => { setTeacherUser(user); navigate('teacher') }} />}
        {screen === 'exam' && currentQuestion && <ExamPage
          questions={examQuestions} currentIndex={currentIndex} question={currentQuestion} answers={answers} marked={marked}
          evidence={evidence} reasoning={reasoning} remaining={remaining} answeredCount={answeredCount}
          saveStatus={DEMO_MODE ? 'Mode demo · sementara di sesi ini' : draftStatus === 'saving' ? 'Menyimpan jawaban…' : draftStatus === 'saved' ? 'Jawaban tersimpan' : draftStatus === 'error' ? 'Gagal menyimpan · periksa koneksi' : 'Simpan otomatis aktif saat menjawab'}
          onSelect={value => setAnswers(prev => ({ ...prev, [currentQuestion.id]: value }))}
          onEvidence={value => setEvidence(prev => ({ ...prev, [currentQuestion.id]: value }))}
          onReasoning={value => setReasoning(prev => ({ ...prev, [currentQuestion.id]: value }))}
          onIndex={setCurrentIndex} onMark={() => setMarked(prev => prev.includes(currentQuestion.id) ? prev.filter(id => id !== currentQuestion.id) : [...prev, currentQuestion.id])}
          onSubmit={() => setConfirmSubmit(true)}
        />}
        {screen === 'result' && result && <ResultPage result={result} questions={examQuestions} answers={answers} feedback={feedback}
          evidence={evidence} reasoning={reasoning} reflection={reflection} onReflection={setReflection} onSaveReflection={saveReflection}
          onHome={() => navigate('home')} onHistory={() => navigate('history')} />}

        {screen === 'home' && <section id="student-start" className="student-start-section"><StudentStartForm
          demo={DEMO_MODE} configured={supabaseConfigured} loggedIn={Boolean(studentUser)} name={studentName} nisn={nisn}
          className={className} code={classCode} password={studentPassword} saving={saving}
          onName={setStudentName} onNisn={setNisn} onClass={setClassName} onCode={setClassCode} onPassword={setStudentPassword}
          onLogin={loginStudent} onStart={beginExam} showToast={showToast}
        /></section>}
      </main>

      {screen !== 'exam' && screen !== 'result' && <Footer />}
      {confirmSubmit && <div className="modal-backdrop"><div className="confirm-modal"><div className="modal-icon">✓</div><h2>Kumpulkan jawaban?</h2><p>Anda telah menjawab <strong>{answeredCount} dari 30 soal</strong>. Soal yang belum dijawab akan dinilai kosong. Setelah dikumpulkan, jawaban tidak dapat diubah.</p><div className="modal-actions"><button className="btn btn-outline" onClick={() => setConfirmSubmit(false)}>Periksa lagi</button><button className="btn btn-primary" onClick={submitExam} disabled={saving}>{saving ? 'Menyimpan…' : 'Ya, kumpulkan'}</button></div></div></div>}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  )
}

function HomePage({ onModules, onExam, onTeacher }: { onModules: () => void; onExam: () => void; onTeacher: () => void }) {
  return <>
    <section className="hero-section">
      <div className="hero-copy">
        <div className="eyebrow"><span className="eyebrow-dot" /> RUANG BELAJAR TKA · KELAS VI</div>
        <h1>Belajar cermat.<br /><span>Berpikir tepat.</span><br />Siap menghadapi TKA.</h1>
        <p>Ruang belajar Bahasa Indonesia untuk memahami teks, menemukan bukti, menyusun informasi, dan berlatih dengan strategi yang tepat.</p>
        <div className="hero-buttons"><button className="btn btn-primary btn-large" onClick={onModules}>Mulai belajar <span>→</span></button><button className="btn btn-outline btn-large" onClick={onExam}>Coba simulasi 30 soal</button></div>
        <div className="hero-meta"><span>✦ 4 modul belajar</span><span>✦ 60 soal orisinal</span><span>✦ Simulasi 30 soal</span></div>
      </div>
      <div className="hero-visual">
        <div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" />
        <div className="book-illustration"><div className="book-spine" /><div className="book-page"><span className="book-line long" /><span className="book-line" /><span className="book-line medium" /><span className="book-line short" /><div className="book-check">✓</div></div></div>
        <div className="floating-note note-one"><span>01</span><strong>Pahami teks</strong><small>Baca dengan teliti</small></div>
        <div className="floating-note note-two"><span>02</span><strong>Temukan bukti</strong><small>Jawab dengan alasan</small></div>
        <div className="floating-spark">✦</div>
      </div>
    </section>
    <section className="section-block competency-section">
      <div className="section-heading"><div><span className="eyebrow">FOKUS PEMBELAJARAN</span><h2>Empat kemampuan utama</h2><p>Semua materi dan latihan diarahkan pada kompetensi Pemahaman Tekstual.</p></div><span className="section-index">01 / 04</span></div>
      <div className="competency-grid">
        {[
          ['01','Aa','Kosakata umum dan khusus','Kenali istilah dan maknanya dalam berbagai bidang.'],
          ['02','⌕','Identifikasi objek','Temukan objek melalui ciri dan kosakata dalam teks.'],
          ['03','▤','Ikhtisar dan bagan','Susun kembali informasi agar ringkas dan teratur.'],
          ['04','≡','Informasi tersurat','Temukan fakta yang dinyatakan langsung dalam teks.']
        ].map(item => <div className="competency-card" key={item[0]}><div className="competency-top"><span>{item[0]}</span><b>{item[1]}</b></div><h3>{item[2]}</h3><p>{item[3]}</p><div className="card-arrow">↗</div></div>)}
      </div>
    </section>
    <section className="how-section"><div className="how-left"><span className="eyebrow">CARA BELAJAR</span><h2>Belajar bertahap,<br />maju lebih percaya diri.</h2><p>Mulai dari memahami konsep, mencoba latihan, lalu mengukur kesiapan melalui simulasi.</p></div><div className="how-steps"><div><span>01</span><div><strong>Belajar materi</strong><p>Baca penjelasan, contoh, dan tabel pada empat modul.</p></div></div><div><span>02</span><div><strong>Berlatih aktif</strong><p>Kerjakan latihan dan tunjukkan bukti dari teks.</p></div></div><div><span>03</span><div><strong>Simulasi TKA</strong><p>Kerjakan 30 soal acak dengan waktu 90 menit.</p></div></div><div><span>04</span><div><strong>Evaluasi diri</strong><p>Pelajari pembahasan dan tuliskan refleksi.</p></div></div></div></section>
    <section className="teacher-callout"><div><span className="eyebrow">UNTUK PENDIDIK</span><h2>Pantau proses belajar dengan lebih terarah.</h2><p>Dasbor guru menyediakan rekap nilai, perkembangan kelas, analisis kompetensi, dan hasil tiap siswa melalui database Supabase.</p></div><button className="btn btn-light" onClick={onTeacher}>Masuk dasbor guru →</button></section>
  </>
}

function StudentStartForm(props: {
  demo: boolean; configured: boolean; loggedIn: boolean; name: string; nisn: string; className: string; code: string; password: string; saving: boolean;
  onName: (v: string) => void; onNisn: (v: string) => void; onClass: (v: string) => void; onCode: (v: string) => void; onPassword: (v: string) => void;
  onLogin: (e: FormEvent<HTMLFormElement>) => void; onStart: (v: { name: string; nisn: string; className: string; code: string }) => void; showToast: (v: string) => void
}) {
  const [expanded, setExpanded] = useState(false)
  return <div className="start-card">
    <div className="start-copy"><span className="eyebrow">MULAI SIMULASI</span><h2>Siap menguji pemahamanmu?</h2><p>Simulasi berisi 30 soal dengan tiga tipe soal dan waktu pengerjaan 90 menit.</p><div className="start-facts"><span>◷ 90 menit</span><span>▦ 30 soal</span><span>✓ Nilai otomatis</span></div></div>
    <div className="start-form-wrap">
      {props.demo ? <>
        <div className="demo-notice"><b>Mode demonstrasi lokal</b><span>Hasil hanya tersimpan di browser/perangkat ini. Kode kelas: <strong>DEMO6</strong>.</span></div>
        <label>Nama lengkap<input value={props.name} onChange={e => props.onName(e.target.value)} placeholder="Nama siswa" /></label>
        <label>NISN<input value={props.nisn} onChange={e => props.onNisn(e.target.value)} placeholder="Nomor NISN" /></label>
        <label>Kelas<select value={props.className} onChange={e => props.onClass(e.target.value)}>{CLASS_NAMES.map(c => <option key={c}>{c}</option>)}</select></label>
        <label>Kode kelas<input value={props.code} onChange={e => props.onCode(e.target.value)} placeholder="DEMO6" /></label>
        <button className="btn btn-primary btn-full" onClick={() => props.onStart({ name: props.name, nisn: props.nisn, className: props.className, code: props.code })} disabled={props.saving}>{props.saving ? 'Menyiapkan soal…' : 'Mulai simulasi 30 soal →'}</button>
      </> : !props.configured ? <div className="cloud-setup-box"><div className="cloud-setup-icon">☁</div><h3>Simulasi daring belum diaktifkan</h3><p>Hubungkan URL dan publishable key Supabase, jalankan migration dan seed, lalu buat akun siswa melalui dasbor guru.</p><span>Petunjuk lengkap tersedia di README.</span></div> : <>
        {!props.loggedIn ? <form onSubmit={props.onLogin} className="form-stack">
          <div className="form-title"><b>Masuk sebagai siswa</b><small>Gunakan NISN dan kata sandi dari guru.</small></div>
          <label>NISN<input value={props.nisn} onChange={e => props.onNisn(e.target.value)} placeholder="Masukkan NISN" /></label>
          <label>Kata sandi<input type="password" value={props.password} onChange={e => props.onPassword(e.target.value)} placeholder="Kata sandi siswa" /></label>
          <button className="btn btn-primary btn-full" disabled={props.saving}>{props.saving ? 'Memeriksa…' : 'Masuk ke akun siswa'}</button>
        </form> : <>
          <div className="logged-in-note"><span className="status-dot" /> Akun siswa sudah terhubung</div>
          <label>Nama lengkap<input value={props.name} onChange={e => props.onName(e.target.value)} placeholder="Nama siswa" /></label>
          <label>NISN<input value={props.nisn} onChange={e => props.onNisn(e.target.value)} disabled /></label>
          <label>Kelas<input value={props.className} readOnly aria-readonly="true" /></label>
          <label>Kode kelas<input value={props.code} onChange={e => props.onCode(e.target.value)} placeholder="Kode dari guru" /></label>
          <button className="btn btn-primary btn-full" onClick={() => props.onStart({ name: props.name, nisn: props.nisn, className: props.className, code: props.code })} disabled={props.saving}>{props.saving ? 'Menyiapkan soal…' : 'Mulai simulasi 30 soal →'}</button>
        </>}
      </>}
      <div className="exam-note">Pastikan koneksi internet stabil dan siapkan waktu tanpa gangguan.</div>
    </div>
  </div>
}

function ModulesPage({ onOpen }: { onOpen: (module: LearningModule) => void }) {
  const accents = ['blue', 'violet', 'teal', 'amber']
  return <div className="page-wrap"><div className="page-heading"><span className="eyebrow">PUSAT MATERI</span><h1>Empat modul untuk<br /><span>memahami teks.</span></h1><p>Pelajari setiap konsep secara bertahap. Setiap modul berisi tujuan, penjelasan, contoh, langkah menjawab, latihan, dan refleksi.</p></div>
    <div className="module-list">{learningModules.map((m, i) => <article className="module-card" key={m.id}><div className={`module-number ${accents[i]}`}>0{m.id}</div><div className="module-content"><span className="module-kicker">MODUL 0{m.id} · PEMAHAMAN TEKSTUAL</span><h2>{m.title}</h2><p>{m.subtitle}</p><div className="module-progress"><span>Tujuan: {m.objectives.length} kompetensi belajar</span><span>Materi mandiri</span></div></div><button className="btn btn-outline" onClick={() => onOpen(m)}>Pelajari modul <span>→</span></button></article>)}</div>
    <div className="bank-info"><div><b>Bank soal TKA</b><p>60 soal orisinal · 20 pilihan ganda · 20 MCMA · 20 kategori</p></div><div className="bank-pills"><span>15 soal per kompetensi</span><span>5 soal per tipe/kompetensi</span></div></div>
  </div>
}

function ModuleIllustration({ id }: { id: number }) {
  const diagrams = {
    1: { title: 'Kata umum dan khusus', items: [{ icon: 'A', label: 'Kosakata umum', note: 'Bisa dipakai pada banyak bidang' }, { icon: '✦', label: 'Kosakata khusus', note: 'Istilah yang terkait bidang tertentu' }], result: 'Contoh: hasil · kompos · persemaian' },
    2: { title: 'Kenali objek dari petunjuk', items: [{ icon: '◈', label: 'Bentuk / bagian', note: 'Apa ciri yang terlihat?' }, { icon: '⚙', label: 'Fungsi / kebiasaan', note: 'Apa kegunaan atau tindakannya?' }], result: 'Gabungkan beberapa petunjuk → objek' },
    3: { title: 'Susun kembali informasi', items: [{ icon: '▤', label: 'Baca teks', note: 'Temukan topik dan rincian penting' }, { icon: '⌁', label: 'Pilih bentuk', note: 'Ikhtisar · alur · bagan · tabel' }], result: 'Informasi inti tersusun ringkas dan runtut' },
    4: { title: 'Cari fakta yang tertulis', items: [{ icon: '?', label: 'Kata tanya', note: 'Siapa · kapan · di mana · berapa' }, { icon: '⌕', label: 'Bukti kalimat', note: 'Temukan bagian yang menyebutkannya' }], result: 'Jawaban harus sama dengan informasi dalam teks' }
  } as const
  const diagram = diagrams[id as keyof typeof diagrams] ?? diagrams[1]
  return <section className="module-illustration" aria-label={`Ilustrasi ${diagram.title}`}>
    <div className="illustration-heading"><span className="eyebrow">GAMBARAN KONSEP</span><b>{diagram.title}</b></div>
    <div className="illustration-flow">{diagram.items.map((item, index) => <div className="illustration-step" key={item.label}><span className="illustration-icon">{item.icon}</span><div><b>{item.label}</b><small>{item.note}</small></div>{index === 0 && <span className="illustration-plus">+</span>}</div>)}<span className="illustration-arrow">↓</span><div className="illustration-result">{diagram.result}</div></div>
  </section>
}

function ModulePage({ module, onBack, onProgress }: { module: LearningModule; onBack: () => void; onProgress: (status: 'started' | 'completed') => void }) {
  const [practiceChoice, setPracticeChoice] = useState<number | null>(null)
  const [checked, setChecked] = useState(false)
  const [reflection, setReflection] = useState('')
  return <div className="page-wrap module-detail"><button className="back-link" onClick={onBack}>← Kembali ke daftar modul</button>
    <div className="module-detail-heading"><span className="eyebrow">MODUL 0{module.id} · PEMAHAMAN TEKSTUAL</span><h1>{module.title}</h1><p>{module.intro}</p><div className="competency-label">{module.competency}</div></div>
    <ModuleIllustration id={module.id} />
    <section className="lesson-panel"><h2>Tujuan pembelajaran</h2><p>Setelah mempelajari modul ini, kamu diharapkan mampu:</p><div className="objective-grid">{module.objectives.map((o, i) => <div key={o}><span>0{i + 1}</span>{o}</div>)}</div></section>
    <section className="lesson-content"><div className="lesson-main"><div className="lesson-section-title"><span>01</span><div><h2>Pelajari konsepnya</h2><p>Baca setiap bagian secara berurutan.</p></div></div>
      {module.sections.map((s, i) => <article className="explain-block" key={s.heading}><h3>{s.heading}</h3><p>{s.body}</p>{s.bullets && <ul>{s.bullets.map(b => <li key={b}>{b}</li>)}</ul>}</article>)}
      <div className="daily-example"><div className="example-icon">✦</div><div><b>Contoh dalam kehidupan sehari-hari</b><p>{module.dailyExample}</p></div></div>
    </div><aside className="lesson-aside"><div className="aside-sticky"><span className="eyebrow">PANDUAN BELAJAR</span><h3>Ingat langkah ini</h3><ol>{module.steps.map((s, i) => <li key={s}><span>{i + 1}</span>{s}</li>)}</ol><div className="aside-tip"><b>Tips pembaca teliti</b><p>Selalu kembali ke stimulus. Bukti jawaban harus berasal dari teks yang sedang dibaca.</p></div></div></aside></section>
    <section className="lesson-panel"><div className="panel-title-row"><div><span className="eyebrow">RINGKASAN VISUAL</span><h2>Tabel panduan</h2></div><span className="small-label">Baca dan bandingkan</span></div><div className="table-scroll"><table className="learning-table"><thead><tr>{module.table.headers.map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>{module.table.rows.map((r, i) => <tr key={i}>{r.map((v, j) => <td key={j}>{v}</td>)}</tr>)}</tbody></table></div></section>
    <section className="worked-panel"><div className="worked-label">CONTOH SOAL & PEMBAHASAN</div><h2>Coba ikuti cara berpikirnya.</h2><div className="stimulus-box"><span>{module.id === 1 ? 'CATATAN' : module.id === 2 ? 'DESKRIPSI' : module.id === 3 ? 'TEKS' : 'PENGUMUMAN'}</span><p>{module.worked.stimulus}</p></div><h3>{module.worked.prompt}</h3><div className="answer-box"><b>Jawaban: {module.worked.answer}</b><p>{module.worked.reasoning}</p></div></section>
    <section className="lesson-panel mistakes-panel"><span className="eyebrow">WASPADAI KESALAHAN</span><h2>Kesalahan umum dan cara memperbaikinya</h2><div className="mistake-grid">{module.mistakes.map((m, i) => <div className="mistake-card" key={m.wrong}><div className="mistake-count">0{i + 1}</div><div><b>{m.wrong}</b><p>{m.fix}</p></div></div>)}</div></section>
    <section className="practice-panel"><div className="practice-top"><div><span className="eyebrow">LATIHAN INTERAKTIF</span><h2>Periksa pemahamanmu.</h2><p>Pilih satu jawaban, lalu tekan periksa.</p></div><span className="practice-badge">1 SOAL LATIHAN</span></div><div className="practice-question">{module.practice.question}</div><div className="practice-options">{module.practice.options.map((o, i) => <label key={o} className={practiceChoice === i ? 'selected' : ''}><input type="radio" name="practice" checked={practiceChoice === i} onChange={() => { setPracticeChoice(i); setChecked(false) }} /><span className="option-letter">{String.fromCharCode(65 + i)}</span>{o}</label>)}</div><button className="btn btn-primary" onClick={() => { setChecked(true); if (practiceChoice === module.practice.answer) onProgress('completed') }} disabled={practiceChoice === null}>Periksa jawaban</button>{checked && <div className={`practice-feedback ${practiceChoice === module.practice.answer ? 'correct' : 'incorrect'}`}><b>{practiceChoice === module.practice.answer ? 'Tepat! Bagus sekali.' : 'Belum tepat. Ayo pelajari kembali.'}</b><p>{module.practice.explanation}</p></div>}</section>
    <section className="lesson-panel summary-panel"><span className="eyebrow">RANGKUMAN</span><h2>Hal penting yang perlu kamu ingat</h2><ul className="summary-list">{module.summary.map(s => <li key={s}><span>✓</span>{s}</li>)}</ul><div className="reflection-box"><div><span className="eyebrow">REFLEKSI PEMBELAJARAN</span><h3>Pikirkan kembali proses belajarmu.</h3></div><div className="reflection-prompts">{module.reflection.map((r, i) => <p key={r}><span>{i + 1}</span>{r}</p>)}</div><textarea value={reflection} onChange={e => setReflection(e.target.value)} placeholder="Tuliskan refleksimu di sini. Catatan ini hanya tersimpan selama halaman terbuka." rows={3} /></div></section>
    <div className="module-next"><div><b>Modul 0{module.id} selesai dipelajari?</b><p>Lanjutkan ke modul berikutnya untuk memperkuat pemahaman.</p></div><button className="btn btn-primary" onClick={() => onBack()}>Kembali ke semua modul →</button></div>
  </div>
}

function ExamPage(props: {
  questions: Question[]; currentIndex: number; question: Question; answers: Record<string, AnswerValue>; marked: string[];
  evidence: Record<string, string>; reasoning: Record<string, string>; remaining: number; answeredCount: number; saveStatus: string;
  onSelect: (v: AnswerValue) => void; onEvidence: (v: string) => void; onReasoning: (v: string) => void;
  onIndex: (v: number) => void; onMark: () => void; onSubmit: () => void
}) {
  const { question: q, answers, currentIndex, questions } = props
  const answer = answers[q.id]
  const mins = Math.floor(props.remaining / 60).toString().padStart(2, '0')
  const secs = (props.remaining % 60).toString().padStart(2, '0')
  const selectedArray = Array.isArray(answer) ? answer : []
  const selectedCategory = answer && typeof answer === 'object' && !Array.isArray(answer) ? answer as Record<string, string> : {}
  const toggleOption = (id: string) => props.onSelect(selectedArray.includes(id) ? selectedArray.filter(x => x !== id) : [...selectedArray, id])
  return <div className="exam-layout">
    <div className="exam-topline"><div><span className="eyebrow">SIMULASI TKA · BAHASA INDONESIA</span><h1>Ruang ujian</h1></div><div className={`timer-box ${props.remaining < 300 ? 'timer-warning' : ''}`}><span>WAKTU TERSISA</span><b>◷ {mins}:{secs}</b></div></div>
    <div className="exam-progress"><div className="progress-copy"><span>Progres pengerjaan</span><b>{props.answeredCount} / 30 soal dijawab</b><small className="save-status">{props.saveStatus}</small></div><div className="progress-track"><span style={{ width: `${props.answeredCount / 30 * 100}%` }} /></div></div>
    <div className="exam-columns"><section className="question-column">
      <div className="question-top"><span className="question-counter">SOAL {String(currentIndex + 1).padStart(2, '0')} <small>/ 30</small></span><div className="question-tags"><span>{q.typeLabel}</span><span>Kompetensi {q.competency}</span><span>{q.difficulty}</span></div><button className={`mark-button ${props.marked.includes(q.id) ? 'marked' : ''}`} onClick={props.onMark}>{props.marked.includes(q.id) ? '⚑ Ditandai' : '⚐ Tandai soal'}</button></div>
      <div className="stimulus-card"><div className="stimulus-heading"><span className="stimulus-icon">▤</span><div><small>{q.stimulusType}</small><b>{q.stimulusTitle}</b></div></div><p>{q.stimulus}</p></div>
      <div className="question-prompt"><h2>{q.prompt}</h2><span>{q.type === 'mcma' ? 'Pilih semua jawaban yang benar.' : q.type === 'category' ? 'Pilih kategori untuk setiap pernyataan.' : 'Pilih satu jawaban yang paling tepat.'}</span></div>
      {q.type === 'single' && <div className="answer-options">{q.options?.map((o, i) => <label className={`answer-option ${answer === o.id ? 'chosen' : ''}`} key={o.id}><input type="radio" name={`q-${q.id}`} checked={answer === o.id} onChange={() => props.onSelect(o.id)} /><span className="option-letter">{String.fromCharCode(65 + i)}</span><span>{o.text}</span></label>)}</div>}
      {q.type === 'mcma' && <div className="answer-options">{q.options?.map((o, i) => <label className={`answer-option ${selectedArray.includes(o.id) ? 'chosen' : ''}`} key={o.id}><input type="checkbox" checked={selectedArray.includes(o.id)} onChange={() => toggleOption(o.id)} /><span className="option-letter">{String.fromCharCode(65 + i)}</span><span>{o.text}</span></label>)}</div>}
      {q.type === 'category' && <div className="category-table"><div className="category-table-head"><span>Pernyataan</span><span>Kategori pilihan</span></div>{q.rows?.map(row => <div className="category-row" key={row.id}><p>{row.text}</p><select value={selectedCategory[row.id] ?? ''} onChange={e => props.onSelect({ ...selectedCategory, [row.id]: e.target.value })}><option value="">Pilih kategori…</option>{q.categoryLabels?.map(label => <option key={label} value={label}>{label}</option>)}</select></div>)}</div>}
      <details className="thinking-tools"><summary>✦ Aktivitas berpikir: bukti dan alasan jawaban <span>(opsional)</span></summary><div className="thinking-fields"><label>Bukti dari teks<textarea value={props.evidence[q.id] ?? ''} onChange={e => props.onEvidence(e.target.value)} rows={2} placeholder="Tuliskan kata atau kalimat yang menjadi bukti jawabanmu…" /></label><label>Alasan memilih jawaban<textarea value={props.reasoning[q.id] ?? ''} onChange={e => props.onReasoning(e.target.value)} rows={2} placeholder="Jelaskan mengapa pilihanmu sesuai dengan teks…" /></label></div></details>
      <div className="question-controls"><button className="btn btn-outline" onClick={() => props.onIndex(Math.max(0, currentIndex - 1))} disabled={currentIndex === 0}>← Sebelumnya</button><span>{currentIndex + 1} dari 30</span>{currentIndex < 29 ? <button className="btn btn-primary" onClick={() => props.onIndex(Math.min(29, currentIndex + 1))}>Berikutnya →</button> : <button className="btn btn-primary" onClick={props.onSubmit}>Selesaikan ujian</button>}</div>
    </section><aside className="exam-sidebar"><div className="navigator-card"><div className="navigator-heading"><b>Navigasi soal</b><small>{props.answeredCount} terjawab</small></div><div className="navigator-grid">{questions.map((item, i) => { const a = answers[item.id]; const answered = Array.isArray(a) ? a.length > 0 : a && typeof a === 'object' ? Object.values(a).some(Boolean) : Boolean(a); return <button key={item.id} className={`${i === currentIndex ? 'current' : ''} ${answered ? 'answered' : ''} ${props.marked.includes(item.id) ? 'flagged' : ''}`} onClick={() => props.onIndex(i)}>{i + 1}</button> })}</div><div className="navigator-legend"><span><i className="legend-current" /> Saat ini</span><span><i className="legend-answered" /> Dijawab</span><span><i className="legend-flagged" /> Ditandai</span></div><button className="btn btn-primary btn-full submit-side" onClick={props.onSubmit}>Kumpulkan jawaban</button></div><div className="exam-reminder"><b>Ingat!</b><p>Baca stimulus dengan cermat. Pada soal MCMA, jawaban benar dapat lebih dari satu. Pada soal kategori, isi semua baris.</p></div></aside></div>
  </div>
}

function ResultPage(props: {
  result: AttemptResult; questions: Question[]; answers: Record<string, AnswerValue>; feedback: Record<string, Feedback>;
  evidence: Record<string, string>; reasoning: Record<string, string>; reflection: string; onReflection: (v: string) => void; onSaveReflection: () => void;
  onHome: () => void; onHistory: () => void
}) {
  const [reviewOpen, setReviewOpen] = useState<string | null>(props.questions[0]?.id ?? null)
  const result = props.result
  const duration = `${Math.floor(result.durationSeconds / 60)} menit ${result.durationSeconds % 60} detik`
  return <div className="page-wrap result-page"><div className="result-heading"><span className="eyebrow">HASIL SIMULASI TKA</span><h1>Latihan selesai.<br /><span>Terus tingkatkan kemampuanmu.</span></h1><p>Periksa hasil, pahami pembahasan, dan gunakan bukti teks untuk memperbaiki cara berpikirmu.</p></div>
    <div className="score-panel"><div className="score-main"><span>SKOR AKHIR</span><div className="score-number">{result.score}<small>/100</small></div><p>{result.score >= 85 ? 'Hebat! Pemahamanmu sangat baik.' : result.score >= 70 ? 'Bagus! Terus berlatih untuk hasil lebih baik.' : 'Terus berlatih. Setiap kesalahan adalah kesempatan belajar.'}</p></div><div className="score-stats"><div><span>Jawaban benar</span><b>{result.correctCount} / {result.total}</b></div><div><span>Waktu pengerjaan</span><b>{duration}</b></div><div><span>Peserta</span><b>{result.studentName}</b></div><div><span>Kelas</span><b>{result.className}</b></div></div></div>
    <div className="result-breakdowns"><section className="breakdown-card"><div className="panel-title-row"><div><span className="eyebrow">ANALISIS HASIL</span><h2>Per subkompetensi</h2></div></div>{Object.entries(result.competencyScores).map(([key, val]) => <div className="breakdown-row" key={key}><div><span>0{key}</span><b>{COMPETENCY_NAMES[Number(key)]}</b><small>{val.correct} dari {val.total} benar</small></div><div className="mini-track"><i style={{ width: `${val.total ? val.correct / val.total * 100 : 0}%` }} /></div></div>)}</section><section className="breakdown-card"><div className="panel-title-row"><div><span className="eyebrow">ANALISIS BENTUK SOAL</span><h2>Per tipe soal</h2></div></div>{(Object.keys(result.typeScores) as QuestionType[]).map(type => { const val = result.typeScores[type]; return <div className="type-breakdown" key={type}><div><b>{TYPE_NAMES[type]}</b><span>{val.correct}/{val.total} benar</span></div><div className="mini-track"><i style={{ width: `${val.total ? val.correct / val.total * 100 : 0}%` }} /></div></div> })}</section></div>
    <section className="review-section"><div className="review-heading"><div><span className="eyebrow">UMPAN BALIK</span><h2>Pembahasan setiap soal</h2><p>Buka tiap soal untuk melihat jawaban dan penjelasannya.</p></div><span className="small-label">{props.questions.length} soal</span></div>
      <div className="review-list">{props.questions.map((q, i) => { const f = props.feedback[q.id]; const good = f?.correct ?? false; return <article className={`review-card ${reviewOpen === q.id ? 'open' : ''}`} key={q.id}><button className="review-toggle" onClick={() => setReviewOpen(reviewOpen === q.id ? null : q.id)}><span className={`review-status ${good ? 'good' : 'bad'}`}>{good ? '✓' : '×'}</span><span className="review-title"><b>Soal {i + 1} · {q.stimulusTitle}</b><small>{q.typeLabel} · Kompetensi {q.competency}</small></span><span className="review-chevron">{reviewOpen === q.id ? '−' : '+'}</span></button>{reviewOpen === q.id && <div className="review-body"><p className="review-prompt">{q.prompt}</p><div className="review-answer-line"><b>Jawabanmu:</b> {formatAnswer(q, props.answers[q.id]) || 'Belum dijawab'}</div><div className="review-answer-line"><b>Kunci jawaban:</b> {formatCorrect(q, f?.correctAnswer)}</div><div className="review-explanation"><b>{good ? 'Mengapa jawaban ini benar?' : 'Pembahasan:'}</b><p>{f?.explanation || 'Pembahasan tersedia setelah kunci jawaban berhasil diperiksa oleh server.'}</p></div>{props.evidence[q.id] && <div className="student-reason"><b>Bukti teks yang kamu pilih</b><p>{props.evidence[q.id]}</p></div>}{props.reasoning[q.id] && <div className="student-reason"><b>Alasanmu</b><p>{props.reasoning[q.id]}</p></div>}<div className="thinking-question">Bandingkan pilihanmu dengan kunci. Bagian mana dari teks yang paling menentukan?</div></div>}</article> })}</div>
    </section>
    <section className="reflection-panel"><span className="eyebrow">BERPIKIR KRITIS & REFLEKSI</span><h2>Belajar dari proses menjawab.</h2><div className="reflection-prompt-grid"><div><b>01 · Bukti</b><p>Apakah setiap jawabanmu didukung oleh kata atau kalimat dalam stimulus?</p></div><div><b>02 · Perbandingan</b><p>Pilihan mana yang hampir kamu pilih, tetapi ternyata kurang tepat? Mengapa?</p></div><div><b>03 · Kesalahan berpikir</b><p>Apakah kamu sempat menebak tanpa membaca seluruh teks atau mengabaikan kata kunci?</p></div><div><b>04 · Perbaikan</b><p>Strategi apa yang akan kamu gunakan pada latihan berikutnya?</p></div></div><textarea rows={4} value={props.reflection} onChange={e => props.onReflection(e.target.value)} placeholder="Tuliskan refleksi dan rencana perbaikanmu…" /><button className="btn btn-primary" onClick={props.onSaveReflection}>Simpan refleksi</button></section>
    <div className="result-actions"><button className="btn btn-outline" onClick={props.onHistory}>Lihat riwayat</button><button className="btn btn-primary" onClick={props.onHome}>Kembali ke beranda →</button></div>
  </div>
}

function formatAnswer(q: Question, answer: AnswerValue | undefined): string {
  if (!answer) return ''
  if (q.type === 'single') return q.options?.find(o => o.id === answer)?.text ?? String(answer)
  if (q.type === 'mcma') return Array.isArray(answer) ? answer.map(id => q.options?.find(o => o.id === id)?.text ?? id).join('; ') : ''
  if (typeof answer === 'object' && !Array.isArray(answer)) return Object.entries(answer).map(([id, val]) => `${q.rows?.find(r => r.id === id)?.text}: ${val}`).join(' · ')
  return String(answer)
}
function formatCorrect(q: Question, correct: unknown): string {
  if (!correct) return '—'
  if (q.type === 'single' && Array.isArray(correct)) return correct.map(id => q.options?.find(o => o.id === id)?.text ?? id).join(', ')
  if (q.type === 'mcma' && Array.isArray(correct)) return correct.map(id => q.options?.find(o => o.id === id)?.text ?? id).join('; ')
  if (typeof correct === 'object') return Object.entries(correct as Record<string, string>).map(([id, val]) => `${q.rows?.find(r => r.id === id)?.text}: ${val}`).join(' · ')
  return String(correct)
}

function HistoryPage({ history, studentUser, onRefresh }: { history: AttemptResult[]; studentUser: User | null; onRefresh: () => void }) {
  const [cloudHistory, setCloudHistory] = useState<AttemptResult[]>([])
  const [reloadVersion, setReloadVersion] = useState(0)
  useEffect(() => {
    const fetchCloud = async () => {
      if (!supabase || !studentUser) { setCloudHistory([]); return }
      const { data: student } = await supabase.from('students').select('id').eq('user_id', studentUser.id).maybeSingle()
      if (!student) return
      const { data } = await supabase.from('evaluation_results').select('id,score,correct_count,total_questions,created_at,competency_breakdown,type_breakdown,exam_sessions(duration_seconds),students(full_name),classes(name)').eq('student_id', student.id).order('created_at', { ascending: false })
      setCloudHistory((data ?? []).map((r: any) => ({ id:r.id,date:r.created_at,studentName:r.students?.full_name ?? '',className:r.classes?.name ?? '',score:Number(r.score),correctCount:r.correct_count,total:r.total_questions,durationSeconds:r.exam_sessions?.duration_seconds ?? 0,competencyScores:r.competency_breakdown,typeScores:r.type_breakdown })))
    }
    void fetchCloud()
  }, [studentUser, reloadVersion])
  const allHistory = studentUser ? cloudHistory : history
  return <div className="page-wrap history-page"><div className="page-heading"><span className="eyebrow">REKAM JEJAK BELAJAR</span><h1>Riwayat <span>latihanmu.</span></h1><p>Gunakan hasil latihan sebelumnya untuk melihat perkembangan dan menentukan materi yang perlu diulang.</p></div><div className="history-toolbar"><span>{allHistory.length} sesi tersimpan {studentUser ? 'di akun daring' : 'di perangkat ini'}</span><button className="btn btn-outline btn-small" onClick={() => { onRefresh(); setReloadVersion(v => v + 1) }}>↻ Perbarui</button></div>{allHistory.length === 0 ? <div className="empty-state"><div>▤</div><h3>Belum ada riwayat latihan</h3><p>Setelah menyelesaikan simulasi, hasilnya akan tampil di halaman ini.</p></div> : <div className="history-table-wrap"><table className="history-table"><thead><tr><th>Tanggal</th><th>Nama</th><th>Kelas</th><th>Skor</th><th>Benar</th><th>Durasi</th></tr></thead><tbody>{allHistory.map(h => <tr key={h.id}><td>{new Date(h.date).toLocaleString('id-ID')}</td><td>{h.studentName}</td><td>{h.className}</td><td><strong className="history-score">{h.score}</strong></td><td>{h.correctCount}/{h.total}</td><td>{Math.floor(h.durationSeconds / 60)} menit</td></tr>)}</tbody></table></div>}{!cloudHistory.length && !DEMO_MODE && <p className="history-cloud-note">Hubungkan Supabase dan masuk ke akun siswa untuk melihat riwayat daring.</p>}</div>
}

function TeacherLogin({ onLoggedIn }: { onLoggedIn: (user: User) => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setError('')
    if (!supabase) return setError('Supabase belum dikonfigurasi. Lengkapi .env terlebih dahulu.')
    setBusy(true)
    const { data, error: authError } = await supabase.auth.signInWithPassword({ email, password })
    if (authError || !data.user) { setError(authError?.message || 'Login tidak berhasil.'); setBusy(false); return }
    const { data: profile } = await supabase.from('profiles').select('role,full_name').eq('id', data.user.id).single()
    if (!profile || !['teacher', 'admin'].includes(profile.role)) {
      await supabase.auth.signOut(); setError('Akun ini tidak memiliki hak akses guru.'); setBusy(false); return
    }
    onLoggedIn(data.user); setBusy(false)
  }
  return <div className="teacher-login-wrap"><div className="teacher-login-card"><div className="teacher-symbol">✦</div><span className="eyebrow">AREA PENDIDIK</span><h1>Selamat datang,<br /><span>Guru.</span></h1><p>Masuk untuk melihat hasil belajar siswa dan mengelola kelas yang menjadi tanggung jawab Anda.</p><form onSubmit={submit} className="form-stack"><label>Email guru<input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="nama@sekolah.sch.id" required /></label><label>Kata sandi<input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Kata sandi" required /></label>{error && <div className="form-error">{error}</div>}<button className="btn btn-primary btn-full" disabled={busy}>{busy ? 'Memeriksa…' : 'Masuk ke dasbor →'}</button></form><small className="secure-note">Akses guru dilindungi Supabase Authentication dan kebijakan RLS.</small></div></div>
}

function TeacherDashboard({ user, onLogout, showToast }: { user: User; onLogout: () => void; showToast: (v: string) => void }) {
  const [classes, setClasses] = useState<any[]>([])
  const [selectedClass, setSelectedClass] = useState('')
  const [rows, setRows] = useState<any[]>([])
  const [studentList, setStudentList] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [className, setClassName] = useState('')
  const [accessCode, setAccessCode] = useState('')
  const [studentName, setStudentName] = useState('')
  const [studentNisn, setStudentNisn] = useState('')
  const [studentPassword, setStudentPassword] = useState('')
  const [trendStudentId, setTrendStudentId] = useState('')
  const [detail, setDetail] = useState<any | null>(null)
  const [answersDetail, setAnswersDetail] = useState<any[]>([])
  const [tab, setTab] = useState<'results' | 'students' | 'manage'>('results')
  const [busy, setBusy] = useState(false)

  const loadClasses = useCallback(async () => {
    if (!supabase) return
    setLoading(true)
    const { data, error } = await supabase.from('teacher_class_assignments').select('class_id, classes(id,name,grade)').eq('teacher_id', user.id)
    if (error) showToast(error.message)
    const list = (data ?? []).map((r: any) => r.classes).filter(Boolean)
    setClasses(list)
    setSelectedClass(current => current || list[0]?.id || '')
    setLoading(false)
  }, [user.id, showToast])

  const loadResults = useCallback(async () => {
    if (!supabase || !selectedClass) { setRows([]); return }
    setLoading(true)
    const [{ data, error }, { data: students }] = await Promise.all([
      supabase.from('evaluation_results').select('id,score,correct_count,total_questions,created_at,competency_breakdown,type_breakdown,reflection,student_id,exam_session_id,students(full_name,nisn),exam_sessions(duration_seconds,submitted_at,status)').eq('class_id', selectedClass).order('created_at', { ascending: false }),
      supabase.from('students').select('id,full_name,nisn').eq('class_id', selectedClass).order('full_name')
    ])
    if (error) showToast(error.message)
    setRows(data ?? [])
    setStudentList(students ?? [])
    setLoading(false)
  }, [selectedClass, showToast])

  useEffect(() => { loadClasses() }, [loadClasses])
  useEffect(() => { loadResults() }, [loadResults])

  const selected = classes.find(c => c.id === selectedClass)
  const avg = rows.length ? Math.round(rows.reduce((sum, r) => sum + Number(r.score || 0), 0) / rows.length) : 0
  const studentIds = new Set(rows.map(r => r.student_id))
  const trendId = studentList.some(s => s.id === trendStudentId) ? trendStudentId : (studentList[0]?.id ?? '')
  const trendRows = rows.filter(r => r.student_id === trendId).slice().sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())

  const createClass = async (e: FormEvent) => {
    e.preventDefault()
    if (!supabase || !className.trim()) return
    const code = accessCode.trim() || generateAccessCode()
    setBusy(true)
    const { data, error } = await supabase.functions.invoke('create-class', { body: { name: className.trim(), grade: 6, access_code: code } })
    setBusy(false)
    if (error || data?.error) return showToast(error?.message || data?.error || 'Gagal membuat kelas.')
    setClassName(''); setAccessCode(''); await loadClasses(); showToast(`Kelas berhasil dibuat. Kode akses: ${data.access_code || code}`)
  }

  const createStudent = async (e: FormEvent) => {
    e.preventDefault()
    if (!supabase || !selectedClass) return
    setBusy(true)
    const { data, error } = await supabase.functions.invoke('create-student', { body: { class_id: selectedClass, full_name: studentName, nisn: studentNisn, password: studentPassword } })
    setBusy(false)
    if (error || data?.error) return showToast(error?.message || data?.error || 'Gagal membuat akun siswa.')
    setStudentName(''); setStudentNisn(''); setStudentPassword(''); showToast('Akun siswa dibuat. Bagikan NISN dan kata sandi secara pribadi.')
  }

  const openDetail = async (row: any) => {
    setDetail(row); setAnswersDetail([])
    if (!supabase || !row.exam_session_id) return
    const { data, error } = await supabase.from('student_answers').select('question_id,answer,evidence,reasoning,is_correct,question_bank(stimulus_title,prompt,stimulus,question_type,options,category_labels,rows)').eq('session_id', row.exam_session_id)
    if (error) showToast(error.message)
    setAnswersDetail(data ?? [])
  }

  const downloadCsv = () => {
    const headers = ['Tanggal', 'Nama', 'NISN', 'Skor', 'Benar', 'Total', 'Durasi detik']
    const lines = rows.map(r => [new Date(r.created_at).toLocaleString('id-ID'), r.students?.full_name ?? '', r.students?.nisn ?? '', r.score, r.correct_count, r.total_questions, r.exam_sessions?.duration_seconds ?? ''])
    const csv = [headers, ...lines].map(row => row.map(v => `"${String(v ?? '').replaceAll('"', '""')}"`).join(',')).join('\n')
    const url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a'); a.href = url; a.download = `hasil-ruang-tka-${selected?.name || 'kelas'}.csv`; a.click(); URL.revokeObjectURL(url)
  }

  return <div className="page-wrap teacher-dashboard"><div className="teacher-dashboard-head"><div><span className="eyebrow">PANEL PENDIDIK</span><h1>Dasbor <span>guru.</span></h1><p>Selamat datang, {user.email}. Data dibatasi pada kelas yang Anda kelola.</p></div><div className="teacher-head-actions"><button className="btn btn-outline btn-small" onClick={loadResults}>↻ Perbarui</button><button className="btn btn-quiet btn-small" onClick={onLogout}>Keluar</button></div></div>
    <div className="teacher-tabs"><button className={tab === 'results' ? 'active' : ''} onClick={() => setTab('results')}>Ringkasan hasil</button><button className={tab === 'students' ? 'active' : ''} onClick={() => setTab('students')}>Daftar siswa</button><button className={tab === 'manage' ? 'active' : ''} onClick={() => setTab('manage')}>Kelola kelas</button></div>
    {tab !== 'manage' && <div className="class-select-row"><label>Kelas yang dikelola<select value={selectedClass} onChange={e => setSelectedClass(e.target.value)}>{classes.map(c => <option key={c.id} value={c.id}>{c.name} · Kelas {c.grade}</option>)}</select></label>{selected && <span className="class-chip">{selected.name}</span>}</div>}
    {tab === 'results' && <>
      <div className="teacher-stat-grid"><div><span>JUMLAH SISWA MENGERJAKAN</span><b>{studentIds.size}</b><small>berdasarkan sesi yang tersimpan</small></div><div><span>SESI PENGERJAAN</span><b>{rows.length}</b><small>seluruh hasil pada kelas terpilih</small></div><div><span>RATA-RATA KELAS</span><b>{avg}</b><small>skala 0–100</small></div><div><span>SKOR TERTINGGI</span><b>{rows.length ? Math.max(...rows.map(r => r.score)) : '—'}</b><small>hasil terbaik</small></div></div>
      <div className="teacher-report-grid"><section className="report-card"><div className="report-card-head"><div><span className="eyebrow">REKAP HASIL</span><h2>Hasil pengerjaan siswa</h2></div><div className="report-actions"><button className="btn btn-outline btn-small" onClick={downloadCsv}>↓ CSV</button><button className="btn btn-outline btn-small" onClick={() => window.print()}>Cetak / PDF</button></div></div>{loading ? <div className="empty-inline">Memuat data kelas…</div> : rows.length === 0 ? <div className="empty-inline">Belum ada siswa yang mengumpulkan simulasi pada kelas ini.</div> : <div className="teacher-results-table"><table><thead><tr><th>Siswa</th><th>Skor</th><th>Benar</th><th>Tanggal</th><th>Durasi</th><th>Detail</th></tr></thead><tbody>{rows.map(r => <tr key={r.id}><td><b>{r.students?.full_name ?? 'Siswa'}</b><small>{r.students?.nisn ?? ''}</small></td><td><strong className="history-score">{r.score}</strong></td><td>{r.correct_count}/{r.total_questions}</td><td>{new Date(r.created_at).toLocaleDateString('id-ID')}</td><td>{Math.floor((r.exam_sessions?.duration_seconds ?? 0)/60)} mnt</td><td><button className="text-action" onClick={() => openDetail(r)}>Lihat jawaban →</button></td></tr>)}</tbody></table></div>}</section>
        <section className="report-card"><div className="report-card-head"><div><span className="eyebrow">PERKEMBANGAN INDIVIDU</span><h2>Grafik perkembangan siswa</h2></div><label className="trend-picker">Pilih siswa<select value={trendId} onChange={e => setTrendStudentId(e.target.value)}>{studentList.map(student => <option key={student.id} value={student.id}>{student.full_name}</option>)}</select></label></div>{trendRows.length === 0 ? <div className="empty-inline">Grafik akan tampil setelah siswa mengumpulkan simulasi.</div> : <><div className="trend-chart"><div className="trend-y-labels"><span>100</span><span>75</span><span>50</span><span>25</span><span>0</span></div><svg viewBox="0 0 360 150" role="img" aria-label="Grafik perkembangan nilai siswa" preserveAspectRatio="none"><line x1="18" y1="12" x2="348" y2="12" className="trend-gridline"/><line x1="18" y1="43" x2="348" y2="43" className="trend-gridline"/><line x1="18" y1="74" x2="348" y2="74" className="trend-gridline"/><line x1="18" y1="105" x2="348" y2="105" className="trend-gridline"/><line x1="18" y1="136" x2="348" y2="136" className="trend-gridline"/><polyline className="trend-line" points={trendRows.map((r, i) => `${trendRows.length === 1 ? 183 : 18 + i * 330 / (trendRows.length - 1)},${136 - Number(r.score) * 1.24}`).join(' ')}/>{trendRows.map((r, i) => <circle key={r.id} className="trend-point" cx={trendRows.length === 1 ? 183 : 18 + i * 330 / (trendRows.length - 1)} cy={136 - Number(r.score) * 1.24} r="4"/>)}</svg></div><div className="trend-dates"><span>{new Date(trendRows[0].created_at).toLocaleDateString('id-ID')}</span><b>{trendRows.length} hasil</b><span>{new Date(trendRows[trendRows.length-1].created_at).toLocaleDateString('id-ID')}</span></div><div className="trend-latest">Nilai terakhir: <strong>{trendRows[trendRows.length-1].score}</strong> · Rata-rata siswa: <strong>{Math.round(trendRows.reduce((sum,r)=>sum+Number(r.score),0)/trendRows.length)}</strong></div></>}</section></div>
      <div className="competency-report-grid">{[1,2,3,4].map(c => { const nums = rows.map(r => r.competency_breakdown?.[String(c)]).filter(Boolean); const total = nums.reduce((n, v) => n + Number(v.total || 0), 0); const right = nums.reduce((n, v) => n + Number(v.correct || 0), 0); const pct = total ? Math.round(right / total * 100) : 0; return <div className="competency-report" key={c}><span>KOMPETENSI 0{c}</span><b>{pct}%</b><p>{COMPETENCY_NAMES[c]}</p><div className="mini-track"><i style={{ width: `${pct}%` }} /></div></div> })}</div>
      <div className="type-report-grid">{(['single','mcma','category'] as QuestionType[]).map(type => { const stats = rows.map(r => r.type_breakdown?.[type]).filter(Boolean); const total = stats.reduce((n,v) => n + Number(v.total || 0),0); const right = stats.reduce((n,v) => n + Number(v.correct || 0),0); const pct = total ? Math.round(right/total*100) : 0; return <div className="competency-report" key={type}><span>ANALISIS TIPE SOAL</span><b>{pct}%</b><p>{TYPE_NAMES[type]}</p><div className="mini-track"><i style={{width:`${pct}%`}} /></div></div> })}</div>
    </>}
    {tab === 'students' && <section className="report-card"><div className="report-card-head"><div><span className="eyebrow">DAFTAR PESERTA</span><h2>Siswa dengan hasil tersimpan</h2></div></div>{studentList.length === 0 ? <div className="empty-inline">Belum ada siswa di kelas ini. Buat akun siswa pada menu Kelola kelas.</div> : <div className="student-list">{studentList.map(student => { const latest = rows.find(r => r.student_id === student.id); return <div className="student-list-row" key={student.id}><div className="avatar-small">{(student.full_name ?? 'S').slice(0,1)}</div><div><b>{student.full_name}</b><small>NISN {student.nisn}</small></div><span>{latest ? <>Skor terbaru: <b>{latest.score}</b></> : 'Belum mengerjakan'}</span></div> })}</div>}</section>}
    {tab === 'manage' && <div className="manage-grid"><section className="report-card"><span className="eyebrow">BUAT KELAS</span><h2>Kelas baru</h2><form onSubmit={createClass} className="form-stack"><label>Nama kelas<input value={className} onChange={e => setClassName(e.target.value)} placeholder="Contoh: VI-A" required /></label><label>Kode akses kelas<input value={accessCode} onChange={e => setAccessCode(e.target.value)} placeholder="Min. 8 karakter; kosongkan untuk otomatis" /></label><button className="btn btn-primary" disabled={busy}>{busy ? 'Menyimpan…' : 'Buat kelas'}</button></form><p className="form-hint">Kode akses dibagikan kepada siswa kelas tersebut. Satu siswa bergabung dengan kode kelas yang sesuai.</p></section><section className="report-card"><span className="eyebrow">BUAT AKUN SISWA</span><h2>Tambahkan peserta</h2>{classes.length === 0 ? <p>Buat kelas terlebih dahulu.</p> : <form onSubmit={createStudent} className="form-stack"><label>Kelas<select value={selectedClass} onChange={e => setSelectedClass(e.target.value)}>{classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Nama lengkap<input value={studentName} onChange={e => setStudentName(e.target.value)} required /></label><label>NISN<input value={studentNisn} onChange={e => setStudentNisn(e.target.value)} required /></label><label>Kata sandi awal<input type="password" minLength={8} value={studentPassword} onChange={e => setStudentPassword(e.target.value)} required /></label><button className="btn btn-primary" disabled={busy}>{busy ? 'Membuat akun…' : 'Buat akun siswa'}</button></form>}<p className="form-hint">Sampaikan NISN dan kata sandi awal kepada siswa secara pribadi.</p></section></div>}
    {detail && <div className="detail-overlay"><div className="detail-panel"><div className="detail-head"><div><span className="eyebrow">DETAIL PENGERJAAN</span><h2>{detail.students?.full_name}</h2><p>NISN {detail.students?.nisn} · Skor {detail.score}</p></div><button className="close-detail" onClick={() => setDetail(null)}>×</button></div><div className="answer-detail-list">{answersDetail.length === 0 ? <p>Data jawaban belum tersedia atau sesi tidak dapat ditemukan.</p> : answersDetail.map((a, i) => <div className="answer-detail-item" key={a.question_id}><div><b>Soal {i + 1} · {a.question_bank?.stimulus_title}</b><span className={a.is_correct ? 'text-good' : 'text-bad'}>{a.is_correct ? 'Benar' : 'Belum tepat'}</span></div><p className="detail-stimulus">{a.question_bank?.stimulus}</p><p>{a.question_bank?.prompt}</p><p><strong>Jawaban siswa:</strong> {formatStoredAnswer(a.answer, a.question_bank)}</p>{a.evidence && <p><strong>Bukti teks:</strong> {a.evidence}</p>}{a.reasoning && <p><strong>Alasan siswa:</strong> {a.reasoning}</p>}</div>)}</div><button className="btn btn-outline" onClick={() => window.print()}>Cetak laporan individu</button></div></div>}
  </div>
}

function formatStoredAnswer(answer: any, question: any): string {
  if (answer === null || answer === undefined || answer === '') return 'Belum dijawab'
  if (!question) return JSON.stringify(answer)
  if (question.question_type === 'single') return question.options?.find((o: any) => o.id === answer)?.text ?? String(answer)
  if (question.question_type === 'mcma') return Array.isArray(answer) ? answer.map(id => question.options?.find((o: any) => o.id === id)?.text ?? id).join('; ') : String(answer)
  if (typeof answer === 'object' && !Array.isArray(answer)) return Object.entries(answer).map(([id, value]) => `${question.rows?.find((r: any) => r.id === id)?.text ?? id}: ${String(value)}`).join(' · ')
  return String(answer)
}

function Footer() { return <footer className="site-footer"><div className="footer-brand"><span className="brand-mark">R</span><div><b>RUANG TKA BAHASA INDONESIA</b><small>Belajar, Berlatih, Berpikir, dan Siap Menghadapi TKA.</small></div></div><div className="footer-right"><span>Design by Andri Suwandi</span><small>© 2026 · Ruang Belajar TKA Kelas VI</small></div></footer> }

export default App
