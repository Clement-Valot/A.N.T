import { Server, Socket } from 'socket.io';
import { ClientToServerEvents, ServerToClientEvents } from '@ant/shared';
import { GameEngine } from '../game/GameEngine';

type AppSocket = Socket<ClientToServerEvents, ServerToClientEvents> & {
  data: { userId: string };
};

// Une instance de GameEngine par partie en cours. En production multi-instance
// Railway, remplacer par un lookup Postgres + verrou (ou un service dédié) —
// ce Map suffit pour une seule instance de serveur.
const activeGames = new Map<string, GameEngine>();

export function registerGameHandlers(io: Server<ClientToServerEvents, ServerToClientEvents>, socket: AppSocket) {
  socket.on('join_game', ({ gameId }) => {
    const engine = activeGames.get(gameId);
    if (!engine) {
      socket.emit('error', { code: 'GAME_NOT_FOUND', message: `Partie ${gameId} introuvable ou pas encore démarrée.` });
      return;
    }
    socket.join(gameId);
    socket.emit('game_state', engine.getPublicView());
    socket.emit('private_state', engine.getPrivateView(socket.data.userId));
  });

  socket.on('buy_card', ({ marketInstanceId, prerequisiteInstanceIds }) => {
    withEngine(socket, (engine, gameId) => {
      engine.buyCard(socket.data.userId, marketInstanceId, prerequisiteInstanceIds);
      broadcastState(io, engine, gameId);
    });
  });

  socket.on('submit_military_action', ({ action, targetPlayerId }) => {
    withEngine(socket, (engine, gameId) => {
      engine.submitMilitaryAction(socket.data.userId, action, targetPlayerId);
      // L'action reste secrète : on ne renvoie que la vue privée de l'auteur,
      // et on notifie les autres qu'il "a joué" sans révéler quoi (hasActedThisRound).
      socket.emit('private_state', engine.getPrivateView(socket.data.userId));
      io.to(gameId).emit('game_state', engine.getPublicView());
    });
  });

  socket.on('submit_accusation', (_payload) => {
    // TODO: section 10.1 — vérifier que le joueur peut payer la pénalité
    // maximale avant d'accepter l'accusation, puis ne renvoyer le résultat
    // qu'à l'accusateur.
    socket.emit('error', { code: 'NOT_IMPLEMENTED', message: 'submit_accusation pas encore implémenté' });
  });

  socket.on('submit_final_deduction', (_payload) => {
    // TODO: section 10.2/10.3 — n'accepter qu'à la dernière manche, une seule fois.
    socket.emit('error', { code: 'NOT_IMPLEMENTED', message: 'submit_final_deduction pas encore implémenté' });
  });
}

function withEngine(socket: AppSocket, fn: (engine: GameEngine, gameId: string) => void) {
  const gameId = [...socket.rooms].find((room) => room !== socket.id);
  const engine = gameId ? activeGames.get(gameId) : undefined;
  if (!gameId || !engine) {
    socket.emit('error', { code: 'NOT_IN_GAME', message: "Vous n'avez rejoint aucune partie (join_game requis)." });
    return;
  }
  try {
    fn(engine, gameId);
  } catch (err) {
    socket.emit('error', { code: 'ENGINE_ERROR', message: (err as Error).message });
  }
}

function broadcastState(io: Server<ClientToServerEvents, ServerToClientEvents>, engine: GameEngine, gameId: string) {
  io.to(gameId).emit('game_state', engine.getPublicView());
}

export function registerGameForTesting(gameId: string, engine: GameEngine) {
  activeGames.set(gameId, engine);
}
