import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const hasSupabaseConfiguration = Boolean(supabaseUrl && supabaseAnonKey);

// Mantém o módulo importável mesmo quando o .env não foi copiado. O main.tsx
// detecta essa situação e mostra uma orientação clara em vez de uma tela branca.
const clientUrl = supabaseUrl || 'https://configuracao-ausente.supabase.co';
const clientAnonKey = supabaseAnonKey || 'configuracao-ausente';

export const supabase = createClient(clientUrl, clientAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});
