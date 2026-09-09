import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  throw new Error('VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY doivent être définis (voir .env.example).');
}

// Clé anon uniquement : le frontend n'accède jamais aux données de jeu
// directement via Supabase, seulement à l'Auth. La clé service_role reste
// exclusivement côté serveur (apps/server).
export const supabase = createClient(url, anonKey);
