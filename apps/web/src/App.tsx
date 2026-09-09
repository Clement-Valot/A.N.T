import { useEffect, useState } from 'react';
import type { GameStateSnapshot, PrivatePlayerView } from '@ant/shared';
import { supabase } from './lib/supabaseClient';
import { getGameSocket } from './lib/socket';

// Squelette volontairement minimal : pas de routing, pas de plateau. Objectif
// = prouver la chaîne complète Auth Supabase -> Socket.io Railway -> état de
// partie reçu, avant de construire les écrans listés en section 15.2 des règles
// (Lobby, révélation privée, plateau principal, tableau personnel, etc.).
export default function App() {
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [publicState, setPublicState] = useState<GameStateSnapshot | null>(null);
  const [privateState, setPrivateState] = useState<PrivatePlayerView | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setUserEmail(data.session?.user.email ?? null);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserEmail(session?.user.email ?? null);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  async function signInWithMagicLink(email: string) {
    const { error } = await supabase.auth.signInWithOtp({ email });
    if (error) setError(error.message);
  }

  async function joinGame(gameId: string) {
    try {
      const socket = await getGameSocket();
      socket.on('game_state', setPublicState);
      socket.on('private_state', setPrivateState);
      socket.on('error', (payload) => setError(payload.message));
      socket.emit('join_game', { gameId });
    } catch (err) {
      setError((err as Error).message);
    }
  }

  if (!userEmail) {
    return <LoginForm onSubmit={signInWithMagicLink} error={error} />;
  }

  return (
    <div>
      <p>Connecté : {userEmail}</p>
      <button onClick={() => joinGame('TODO-remplacer-par-un-vrai-gameId')}>Rejoindre une partie</button>
      {error && <p style={{ color: 'red' }}>{error}</p>}
      {publicState && <pre>{JSON.stringify(publicState, null, 2)}</pre>}
      {privateState && <pre>{JSON.stringify(privateState, null, 2)}</pre>}
    </div>
  );
}

function LoginForm({ onSubmit, error }: { onSubmit: (email: string) => void; error: string | null }) {
  const [email, setEmail] = useState('');
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(email);
      }}
    >
      <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email" required />
      <button type="submit">Recevoir un lien de connexion</button>
      {error && <p style={{ color: 'red' }}>{error}</p>}
    </form>
  );
}
