import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { Server, Socket } from 'socket.io';
import { ClientToServerEvents, ServerToClientEvents } from '@ant/shared';
import { verifySupabaseToken } from './supabase';
import { registerGameHandlers } from './sockets/handlers';

const PORT = process.env.PORT ? Number(process.env.PORT) : 4000;
const WEB_ORIGIN = process.env.WEB_ORIGIN ?? 'http://localhost:5173';

const app = express();
app.use(cors({ origin: WEB_ORIGIN }));
app.get('/health', (_req, res) => res.json({ ok: true }));

const httpServer = createServer(app);
const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
  cors: { origin: WEB_ORIGIN },
});

// Auth à la connexion : le client passe le JWT Supabase (session en cours),
// jamais la clé service_role. Une connexion refusée ici ne rejoint aucune room
// donc ne peut recevoir aucun état de partie.
io.use(async (socket, next) => {
  const token = socket.handshake.auth?.accessToken as string | undefined;
  if (!token) return next(new Error('AUTH_REQUIRED'));

  const user = await verifySupabaseToken(token);
  if (!user) return next(new Error('AUTH_INVALID'));

  (socket as Socket & { data: { userId: string } }).data.userId = user.id;
  next();
});

io.on('connection', (socket) => {
  registerGameHandlers(io, socket as Socket<ClientToServerEvents, ServerToClientEvents> & { data: { userId: string } });

  socket.on('disconnect', () => {
    // TODO: si un joueur se déconnecte pendant PROGRAMMATION_MILITAIRE, décider
    // d'une politique par défaut (ex. action Exercice automatique) pour ne pas
    // bloquer la résolution de la manche pour tout le monde.
  });
});

httpServer.listen(PORT, () => {
  console.log(`Serveur A.N.T. sur le port ${PORT}`);
});
