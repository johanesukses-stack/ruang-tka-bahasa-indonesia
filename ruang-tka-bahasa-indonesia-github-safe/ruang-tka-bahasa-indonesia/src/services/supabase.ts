import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const key = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()
export const supabaseConfigured = Boolean(url && key)
export const supabase: SupabaseClient | null = supabaseConfigured ? createClient(url!, key!, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
}) : null

export function studentLoginEmail(nisn: string) {
  return `${nisn.replace(/[^0-9a-zA-Z]/g, '')}@students.ruangtka.example`.toLowerCase()
}

export async function signInStudent(nisn: string, password: string) {
  if (!supabase) throw new Error('Supabase belum dikonfigurasi.')
  return supabase.auth.signInWithPassword({ email: studentLoginEmail(nisn), password })
}

export async function signOut() {
  if (supabase) await supabase.auth.signOut()
}
