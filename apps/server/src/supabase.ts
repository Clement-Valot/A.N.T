import { createClient } from '@supabase/supabase-js';

const url = process.env.SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceRoleKey) {
  throw new Error(
    'SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY doivent être définis (voir .env.example). ' +
      'La clé service_role ne doit JAMAIS être exposée au frontend.'
  );
}

// Le serveur est le seul composant autorisé à utiliser la clé service_role.
// Le frontend (apps/web) utilise uniquement la clé anon + le token utilisateur.
export const supabaseAdmin = createClient(url, serviceRoleKey, {
  auth: { persistSession: false },
});

// Vérifie un JWT Supabase envoyé par le client à la connexion socket et
// retourne l'utilisateur correspondant, ou null si invalide/expiré.
export async function verifySupabaseToken(accessToken: string) {
  const { data, error } = await supabaseAdmin.auth.getUser(accessToken);
  if (error || !data.user) return null;
  return data.user;
}
