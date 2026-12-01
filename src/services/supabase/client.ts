import { createClient } from '@supabase/supabase-js'
import type { Database } from './database.types'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim()
const supabaseKey = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
  || import.meta.env.VITE_SUPABASE_ANON_KEY
)?.trim()

export const supabaseConfiguration = {
  isComplete: Boolean(supabaseUrl && supabaseKey),
  hasPartialConfiguration: Boolean(supabaseUrl) !== Boolean(supabaseKey),
}

export const supabase = (() => {
  if (!supabaseUrl || !supabaseKey) return null
  return createClient<Database>(supabaseUrl, supabaseKey)
})()

export function requireSupabase() {
  if (!supabaseConfiguration.isComplete || !supabase) {
    throw new Error(
      'Scheduling data is not connected. Configure VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.',
    )
  }
  return supabase
}
