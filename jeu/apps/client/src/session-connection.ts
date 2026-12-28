/** Construct a transport without leaking a token-bearing URL or a browser error.
 * Opening is not authentication or synchronization; those remain event-driven.
 * The factory is injected so failure paths can be tested without a real socket.
 */
export function createSessionConnection<T>(endpoint:string,token:string,create:(url:string)=>T):
  {status:"CONNECTING";socket:T}|{status:"ERROR";message:string} {
  try {
    return {status:"CONNECTING",socket:create(`${endpoint}?token=${encodeURIComponent(token)}`)};
  } catch {
    return {status:"ERROR",message:"Impossible d’ouvrir la connexion. Vérifiez les informations de connexion et réessayez. Aucun nouvel envoi automatique."};
  }
}
