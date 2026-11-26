-- RUANG TKA BAHASA INDONESIA | initial schema
-- Jalankan di Supabase SQL Editor. Kunci jawaban tidak disimpan pada question_bank.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  role text not null check (role in ('teacher','student','admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.teachers (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  school_name text,
  created_at timestamptz not null default now()
);

create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  grade integer not null default 6 check (grade between 1 and 6),
  school_name text not null default 'MI Husnayain Sleman',
  created_by uuid not null references public.profiles(id),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique(name, school_name)
);

-- Hash kode akses disimpan pada tabel privat, bukan di tabel kelas yang dapat dibaca siswa.
create table if not exists public.class_access_codes (
  class_id uuid primary key references public.classes(id) on delete cascade,
  access_code_hash text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.teacher_class_assignments (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  class_id uuid not null references public.classes(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(teacher_id, class_id)
);

create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  full_name text not null,
  nisn text not null unique,
  class_id uuid not null references public.classes(id),
  created_at timestamptz not null default now()
);

create table if not exists public.class_memberships (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  joined_at timestamptz not null default now(),
  unique(class_id, student_id)
);

create table if not exists public.question_bank (
  id text primary key,
  competency integer not null check (competency between 1 and 4),
  competency_title text not null,
  question_type text not null check (question_type in ('single','mcma','category')),
  type_label text not null,
  difficulty text not null check (difficulty in ('Mudah','Sedang','Sulit')),
  stimulus_title text not null,
  stimulus_type text not null,
  stimulus text not null,
  prompt text not null,
  options jsonb,
  category_labels jsonb,
  rows jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  check ((question_type in ('single','mcma') and options is not null) or (question_type = 'category' and category_labels is not null and rows is not null))
);

-- Tidak ada kebijakan SELECT untuk authenticated/anon pada tabel kunci jawaban.
-- Edge Function menggunakan service role untuk mengakses tabel ini.
create table if not exists public.question_answer_keys (
  question_id text primary key references public.question_bank(id) on delete cascade,
  correct jsonb not null,
  explanation text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.learning_modules (
  id integer primary key check (id between 1 and 4),
  title text not null,
  subtitle text not null,
  competency text not null,
  content jsonb not null default '{}'::jsonb,
  is_published boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists public.module_progress (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  module_id integer not null references public.learning_modules(id),
  status text not null default 'started' check (status in ('started','completed')),
  last_accessed_at timestamptz not null default now(),
  completed_at timestamptz,
  unique(student_id, module_id)
);

create table if not exists public.exam_sessions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  class_id uuid not null references public.classes(id),
  session_type text not null default 'simulation' check (session_type in ('simulation','practice')),
  total_questions integer not null default 30 check (total_questions between 1 and 60),
  question_ids text[] not null,
  status text not null default 'in_progress' check (status in ('in_progress','submitted','expired')),
  started_at timestamptz not null default now(),
  submitted_at timestamptz,
  duration_seconds integer,
  created_at timestamptz not null default now()
);

create table if not exists public.student_answers (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.exam_sessions(id) on delete cascade,
  question_id text not null references public.question_bank(id),
  answer jsonb,
  evidence text,
  reasoning text,
  is_correct boolean not null default false,
  created_at timestamptz not null default now(),
  unique(session_id, question_id)
);

create table if not exists public.evaluation_results (
  id uuid primary key default gen_random_uuid(),
  exam_session_id uuid not null unique references public.exam_sessions(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  class_id uuid not null references public.classes(id),
  score numeric(5,2) not null check (score between 0 and 100),
  correct_count integer not null,
  total_questions integer not null,
  competency_breakdown jsonb not null default '{}'::jsonb,
  type_breakdown jsonb not null default '{}'::jsonb,
  reflection text,
  created_at timestamptz not null default now()
);

create index if not exists idx_students_class on public.students(class_id);
create index if not exists idx_exam_sessions_student on public.exam_sessions(student_id, created_at desc);
create index if not exists idx_exam_sessions_class on public.exam_sessions(class_id, created_at desc);
create index if not exists idx_evaluation_class on public.evaluation_results(class_id, created_at desc);
create index if not exists idx_student_answers_session on public.student_answers(session_id);
create index if not exists idx_progress_student on public.module_progress(student_id);

-- Helpers RLS. SECURITY DEFINER mencegah rekursi kebijakan antar-tabel.
create or replace function public.is_teacher_for_class(p_class_id uuid)
returns boolean language sql stable security definer set search_path = public
as $$ select exists(select 1 from public.teacher_class_assignments tca where tca.teacher_id = auth.uid() and tca.class_id = p_class_id); $$;

create or replace function public.is_student_for_class(p_class_id uuid)
returns boolean language sql stable security definer set search_path = public
as $$ select exists(select 1 from public.students s where s.user_id = auth.uid() and s.class_id = p_class_id); $$;

create or replace function public.current_student_id()
returns uuid language sql stable security definer set search_path = public
as $$ select id from public.students where user_id = auth.uid() limit 1; $$;

create or replace function public.is_student_member_for_class(p_class_id uuid)
returns boolean language sql stable security definer set search_path = public
as $$ select exists(select 1 from public.class_memberships cm where cm.student_id = public.current_student_id() and cm.class_id = p_class_id); $$;

alter table public.profiles enable row level security;
alter table public.teachers enable row level security;
alter table public.classes enable row level security;
alter table public.class_access_codes enable row level security;
alter table public.teacher_class_assignments enable row level security;
alter table public.students enable row level security;
alter table public.class_memberships enable row level security;
alter table public.question_bank enable row level security;
alter table public.question_answer_keys enable row level security;
alter table public.learning_modules enable row level security;
alter table public.module_progress enable row level security;
alter table public.exam_sessions enable row level security;
alter table public.student_answers enable row level security;
alter table public.evaluation_results enable row level security;

-- Profiles
create policy "profile self read" on public.profiles for select to authenticated using (id = auth.uid());
-- Teacher metadata and class mapping
create policy "teacher self read" on public.teachers for select to authenticated using (user_id = auth.uid());
create policy "teacher assignment self read" on public.teacher_class_assignments for select to authenticated using (teacher_id = auth.uid());
create policy "teacher reads assigned classes" on public.classes for select to authenticated using (public.is_teacher_for_class(id) or public.is_student_for_class(id));
-- Students and class membership
create policy "student self or assigned teacher read" on public.students for select to authenticated using (user_id = auth.uid() or public.is_teacher_for_class(class_id));
create policy "membership self or assigned teacher read" on public.class_memberships for select to authenticated using (student_id = public.current_student_id() or public.is_teacher_for_class(class_id));
-- Student-visible question prompts only. No answers or explanations are stored here.
create policy "published questions read" on public.question_bank for select to anon, authenticated using (is_active = true);
-- question_answer_keys: intentionally no client policy; only service_role may access.
create policy "published modules read" on public.learning_modules for select to anon, authenticated using (is_published = true);
-- Progress belongs to a student; teachers may inspect assigned students.
create policy "student reads own progress or assigned teacher" on public.module_progress for select to authenticated using (student_id = public.current_student_id() or exists(select 1 from public.students s where s.id = student_id and public.is_teacher_for_class(s.class_id)));
create policy "student creates own progress" on public.module_progress for insert to authenticated with check (student_id = public.current_student_id());
create policy "student updates own progress" on public.module_progress for update to authenticated using (student_id = public.current_student_id()) with check (student_id = public.current_student_id());
-- Sessions
create policy "student or assigned teacher reads sessions" on public.exam_sessions for select to authenticated using (student_id = public.current_student_id() or public.is_teacher_for_class(class_id));
create policy "student starts own session" on public.exam_sessions for insert to authenticated with check (student_id = public.current_student_id() and public.is_student_for_class(class_id));
-- Answers: read-only to owners and assigned teachers. Inserts/updates are done by Edge Function.
create policy "student or assigned teacher reads answers" on public.student_answers for select to authenticated using (exists(select 1 from public.exam_sessions es where es.id = session_id and (es.student_id = public.current_student_id() or public.is_teacher_for_class(es.class_id))));
-- Results: student can read own; assigned teacher can read class. Student may update only reflection.
create policy "student or assigned teacher reads evaluations" on public.evaluation_results for select to authenticated using (student_id = public.current_student_id() or public.is_teacher_for_class(class_id));
create policy "student updates own reflection" on public.evaluation_results for update to authenticated using (student_id = public.current_student_id()) with check (student_id = public.current_student_id());

-- Ensure no anonymous/authenticated access to private answer keys.
revoke all on public.question_answer_keys from public, anon, authenticated;
grant all on public.question_answer_keys to service_role;
revoke all on public.class_access_codes from public, anon, authenticated;
grant all on public.class_access_codes to service_role;

grant select on public.question_bank, public.learning_modules to anon, authenticated;
grant select on public.profiles to authenticated;
grant select on public.teachers, public.teacher_class_assignments, public.students, public.class_memberships to authenticated;
revoke all on public.classes from public, anon, authenticated;
grant select (id, name, grade, school_name, is_active, created_at) on public.classes to authenticated;
grant select, insert, update on public.module_progress to authenticated;
grant select, insert on public.exam_sessions to authenticated;
revoke all on public.student_answers from public, anon, authenticated;
grant select on public.student_answers to authenticated;
grant select on public.evaluation_results to authenticated;
revoke update on public.evaluation_results from authenticated;
grant update (reflection) on public.evaluation_results to authenticated;

-- Validasi tambahan: sesi hanya dapat dibuat untuk simulasi 30 soal dan
-- waktu mulai harus dekat dengan waktu server, bukan timestamp masa lalu.
drop policy if exists "student starts own session" on public.exam_sessions;
create policy "student starts own session" on public.exam_sessions
for insert to authenticated
with check (
  student_id = public.current_student_id()
  and public.is_student_for_class(class_id)
  and public.is_student_member_for_class(class_id)
  and total_questions = 30
  and cardinality(question_ids) = 30
  and status = 'in_progress'
  and started_at between now() - interval '30 seconds' and now() + interval '30 seconds'
);

-- Autosave draf melalui RPC terkontrol; siswa tidak diberi hak tulis langsung ke tabel jawaban.
create or replace function public.save_student_answer_drafts(
  p_session_id uuid,
  p_answer_rows jsonb
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session public.exam_sessions%rowtype;
  v_item jsonb;
  v_question_id text;
begin
  if jsonb_typeof(p_answer_rows) is distinct from 'array' then
    raise exception 'Format draf jawaban tidak valid.';
  end if;
  if jsonb_array_length(p_answer_rows) > 30 then
    raise exception 'Jumlah draf melebihi batas sesi.';
  end if;
  select * into v_session from public.exam_sessions where id = p_session_id for update;
  if not found or v_session.student_id <> public.current_student_id() or v_session.status <> 'in_progress' then
    raise exception 'Sesi tidak aktif atau bukan milik siswa ini.';
  end if;
  for v_item in select value from jsonb_array_elements(p_answer_rows)
  loop
    v_question_id := v_item->>'question_id';
    if v_question_id is null or not (v_question_id = any(v_session.question_ids)) then
      raise exception 'Soal tidak termasuk sesi pengerjaan ini.';
    end if;
    insert into public.student_answers(session_id, question_id, answer, evidence, reasoning, is_correct)
    values (
      p_session_id,
      v_question_id,
      v_item->'answer',
      nullif(left(coalesce(v_item->>'evidence',''),2000),''),
      nullif(left(coalesce(v_item->>'reasoning',''),2000),''),
      false
    )
    on conflict (session_id, question_id) do update set
      answer=excluded.answer, evidence=excluded.evidence, reasoning=excluded.reasoning;
  end loop;
end;
$$;
revoke all on function public.save_student_answer_drafts(uuid,jsonb) from public, anon, authenticated;
grant execute on function public.save_student_answer_drafts(uuid,jsonb) to authenticated;

-- Persist jawaban + tutup sesi + simpan evaluasi secara atomik dalam satu transaksi.
create or replace function public.persist_exam_submission(
  p_session_id uuid,
  p_answer_rows jsonb,
  p_duration_seconds integer,
  p_score numeric,
  p_correct_count integer,
  p_competency_breakdown jsonb,
  p_type_breakdown jsonb
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session public.exam_sessions%rowtype;
  v_item jsonb;
  v_result_id uuid;
begin
  if jsonb_typeof(p_answer_rows) is distinct from 'array' then
    raise exception 'Format jawaban tidak valid.';
  end if;
  if jsonb_array_length(p_answer_rows) <> 30 then
    raise exception 'Jumlah jawaban harus tepat 30.';
  end if;
  select * into v_session from public.exam_sessions where id = p_session_id for update;
  if not found or v_session.status <> 'in_progress' then
    raise exception 'Sesi tidak ditemukan atau sudah dikumpulkan.';
  end if;
  for v_item in select value from jsonb_array_elements(p_answer_rows)
  loop
    insert into public.student_answers(session_id, question_id, answer, evidence, reasoning, is_correct)
    values (
      p_session_id,
      v_item->>'question_id',
      v_item->'answer',
      nullif(v_item->>'evidence',''),
      nullif(v_item->>'reasoning',''),
      coalesce((v_item->>'is_correct')::boolean, false)
    )
    on conflict (session_id, question_id) do update set
      answer=excluded.answer, evidence=excluded.evidence,
      reasoning=excluded.reasoning, is_correct=excluded.is_correct;
  end loop;
  update public.exam_sessions
  set status='submitted', submitted_at=now(), duration_seconds=greatest(0,least(5400,p_duration_seconds))
  where id=p_session_id;
  insert into public.evaluation_results(
    exam_session_id, student_id, class_id, score, correct_count, total_questions,
    competency_breakdown, type_breakdown
  ) values (
    p_session_id, v_session.student_id, v_session.class_id, p_score,
    p_correct_count, 30, p_competency_breakdown, p_type_breakdown
  ) returning id into v_result_id;
  return v_result_id;
end;
$$;
revoke all on function public.persist_exam_submission(uuid,jsonb,integer,numeric,integer,jsonb,jsonb) from public, anon, authenticated;
grant execute on function public.persist_exam_submission(uuid,jsonb,integer,numeric,integer,jsonb,jsonb) to service_role;

-- Fungsi helper RLS tidak perlu dapat dipanggil oleh peran anonim.
revoke all on function public.is_teacher_for_class(uuid) from public, anon;
revoke all on function public.is_student_for_class(uuid) from public, anon;
revoke all on function public.current_student_id() from public, anon;
revoke all on function public.is_student_member_for_class(uuid) from public, anon;
grant execute on function public.is_teacher_for_class(uuid) to authenticated;
grant execute on function public.is_student_for_class(uuid) to authenticated;
grant execute on function public.current_student_id() to authenticated;
grant execute on function public.is_student_member_for_class(uuid) to authenticated;
