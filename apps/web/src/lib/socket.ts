import { io, Socket } from 'socket.io-client';
import type { ClientToServerEvents, ServerToClientEvents } from '@ant/shared';
import { supabase } from './supabaseClient';

const SERVER_URL = import.meta.env.VITE_GAME_SERVER_URL;

if (!SERVER_URL) {
  throw new Error('VITE_GAME_SERVER_URL doit pointer vers le serveur Railway (voir .env.example).');
}

let socket: Socket<ServerToClientEvents, ClientToServerEvents> | null = null;

// Crée (ou réutilise) la connexion socket, authentifiée avec la session
// Supabase en cours. À appeler après confirmation que l'utilisateur est connecté.
export async function getGameSocket() {
  if (socket?.connected) return socket;

  const { data } = await supabase.auth.getSession();
  const accessToken = data.session?.access_token;
  if (!accessToken) throw new Error('Aucune session Supabase active — connectez-vous avant de rejoindre une partie.');

  socket = io(SERVER_URL, { auth: { accessToken } });
  return socket;
}
