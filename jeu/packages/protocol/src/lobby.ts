import type {GameId,PlayerId} from "./index";
/** What a member may see. Never contains a token or its hash. */
export interface LobbyView {
 code:string;size:number;you:PlayerId;hostId:PlayerId;gameId:GameId|null;
 members:{playerId:PlayerId;name:string;ready:boolean;present:boolean;/** Played by the server. */auto?:true}[];
}
export type LobbyErrorCode="INVALID_REQUEST"|"INVALID_NAME"|"NAME_TAKEN"|"LOBBY_NOT_FOUND"|"LOBBY_FULL"|"ALREADY_STARTED"|"NOT_A_MEMBER"|"HOST_ONLY"|"PLAYER_NOT_FOUND"|"NOT_ENOUGH_PLAYERS"|"NOT_READY"|"TOO_MANY_LOBBIES"|"TOO_MANY_REQUESTS"|"CONFLICT"|"UNAVAILABLE";
export type LobbyEntry={token:string;lobby:LobbyView};
