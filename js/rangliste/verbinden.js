// Wählt die passende gemeinsame Rangliste
import { connectClaude } from './claude.js';
import { connectSupabase } from './supabase.js';

export async function connectBoards() {
  if (!(await connectClaude())) connectSupabase();
}
