import {SpyCounterIntelPanel,spyCounterIntelCommand,spyCounterIntelError} from "./SpyCounterIntelPanel";
import {MilitarySabotagePanel,militarySabotageCommand,militarySabotageError} from "./MilitarySabotagePanel";
import {MissionReplacementPanel,missionReplacementCommand,missionReplacementError} from "./MissionReplacementPanel";
import {SpyClandestinePanel,spyClandestineCommand,spyClandestineError} from "./SpyClandestinePanel";
import {DiplomatPanel,diplomatCommand,diplomatError} from "./DiplomatPanel";
import {DecisionClock,StageDecisionPanel,stageCommand,stageError} from "./StageDecisionPanel";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import type { GameView, ServerMessage } from "../../../packages/protocol/src/index";
import "./styles.css";
import "./poster.css";
import {WorldMap} from "./WorldMap";
import {ProfileDialog} from "./ProfileDialog";
import {Arrival,useArrival} from "./Arrival";
import {WorldContext,useBoard} from "./world";
import {Brand,IdentityStrip,ProfileButton,RoundTrack,StepTab} from "./GameChrome";
import { initialClientState, sendCommand, isConnectionReplaced } from "./index";
import type { ClientCommand } from "../../../packages/protocol/src/index";
import {MarketPowersPanel} from "./MarketPowersPanel";
import {RepairPanel} from "./RepairPanel";
import {CoverPanel} from "./CoverPanel";
import {DisinformationPanel} from "./DisinformationPanel";
import {GeneralOrderPanel} from "./GeneralOrderPanel";
import {generalOrderCommand,generalOrderError} from "./general-order";
import {disinformationCommand,disinformationError} from "./disinformation";
import {coverCommand,coverError} from "./cover";
import {repairCommand,repairError} from "./repair";
import {isMarketPower,marketPowerCommand,powerError} from "./market-powers";
import { MarketPanel } from "./MarketPanel";
import {MarketCommandGuard,purchaseMarketCommand,marketCommandError,type MarketReceipt} from "./market-command";
import type {MarketDraft} from "./market-draft";
import {MarketResult} from "./MarketResult";
import {CommandRecovery,sendRecoverableCommand} from "./command-recovery";
import {CommandRecoveryPanel} from "./CommandRecoveryPanel";
import { MilitaryPanel } from "./MilitaryPanel";
import { MilitaryCommandGuard, militaryErrorMessage } from "./military";
import { AccusationPanel } from "./AccusationPanel";
import { AccusationCommandGuard, accusationError, isWindowCommand, isAccusationCommand, isStrategistCommand } from "./accusation";
import { AuthoritativeViewSync, emptyPreparationChoices, shouldResetPreparationChoices } from "./view-sync";
import { TruthPanel } from "./TruthPanel";
import { TruthCommandGuard, truthError } from "./truth";
import { FinalResultsPanel } from "./FinalResultsPanel";
import {FinalReveal,useFinalReveal} from "./FinalReveal";
import {clientEndpoint,websocketEndpoint} from "./client-endpoint";
import {createSessionConnection} from "./session-connection";
import {ConnectionWaitingPanel,connectionStatusLabel} from "./ConnectionWaitingPanel";
import {PhaseHeader} from "./PhaseHeader";
import {roleLabel} from "./labels";
import type {ClientState} from "./index";
import {LobbyScreen} from "./LobbyScreen";
import {RoundResultsPanel} from "./RoundResultsPanel";
import {RoundMoment,useRoundMoment} from "./RoundMoment";
import {MenuDialog,SettingsDialog,ShopDialog} from "./SettingsDialog";
import {HelpDialog,Tools} from "./HelpDialog";
import {TalkButton,TalkDialog} from "./TalkPanel";
import {addTalk,isTalkMessage,talkFrame} from "./talk";
import type {TalkView} from "../../../packages/protocol/src/talk";
import {Tutorial,useTutorial} from "./Tutorial";
import {RoleDialog,useRoleDialog} from "./RoleDialog";
import {stepOf} from "./steps";
import {mapScene,useMapLook} from "./looks";
import {playCue,useSound} from "./sound";
import {SeatMemory,lobbyApi} from "./lobby";

const endpointConfig=clientEndpoint({
  VITE_ANT_ISOLATED:(import.meta as ImportMeta & {env:Record<string,unknown>}).env.VITE_ANT_ISOLATED,
  VITE_ANT_ISOLATED_WS_URL:(import.meta as ImportMeta & {env:Record<string,unknown>}).env.VITE_ANT_ISOLATED_WS_URL
});

// Set only by the launcher of the persistent server, which serves /lobby.
const lobbyEnabled=(import.meta as ImportMeta & {env:Record<string,unknown>}).env.VITE_ANT_LOBBY==="1";
/** Special powers that deserve their own arrival. */
const SPECIAL_POWERS=new Set(["DIPLOMAT_PROTECT","SPY_COUNTER_INTEL","SPY_CLANDESTINE_INTEL","DOUBLE_AGENT_COVER","DOUBLE_AGENT_DISINFORMATION","GENERAL_ORDER","SABOTEUR_MILITARY","SABOTEUR_MARKET_CARD","SABOTEUR_MARKET_PLAYER","STRATEGIST_PLAN_MARKET","STRATEGIST_INTERVENE","INTEL_OFFICER_REPLACE_MISSION","SOLDIER_BOOSTED_ATTACK"]);
/** Long forms and rankings keep a column of their own; everything else sits under the map. */
const SIDE_PHASES=new Set<GameView["phase"]>(["TRUTH_PHASE","FINAL_SCORING","DEBRIEF","GAME_ENDED"]);
const seatMemory=new SeatMemory(window.sessionStorage,window.localStorage);
const lobby=lobbyApi((path,init)=>fetch(path,init));

function PowerDrawer({view,onRole,children}:{view:GameView;onRole:()=>void;children:React.ReactNode}){
  const role=roleLabel(view.own!.roleId);
  return view.phase==="PREPARATION"?<section className="powers" aria-label={`Mes pouvoirs : ${role}`}><button type="button" className="secondary role-recall" onClick={onRole}>Mon rôle : {role}<span>Tout savoir sur mes pouvoirs</span></button>{children}</section>
    :<details className="power-drawer" key={`pouvoir:${view.gameId}:${view.round}`}><summary>Mon pouvoir : {role}</summary>{children}</details>;
}

function App() {
  const announceRef=useRef<(event:{kind:"POWER"})=>void>(()=>{});
  const [profile,setProfile]=useState("");
  /** Null: this server has no messages between players. */
  const [talk,setTalk]=useState<TalkView[]|null>(null),[talkTo,setTalkTo]=useState<{to:string|null}|null>(null),[talkError,setTalkError]=useState("");
  const [tokenForm,setTokenForm]=useState(!lobbyEnabled);
  const [token, setToken] = useState("");
const [playerId, setPlayerId] = useState("");
const [connectedPlayerId, setConnectedPlayerId] = useState("");
const [stageMessage,setStageMessage]=useState("");
const [diplomatMessage,setDiplomatMessage]=useState("");
const [clandestineMessage,setClandestineMessage]=useState("");
const [counterMessage,setCounterMessage]=useState("");
const [replacementMessage,setReplacementMessage]=useState("");
const [sabotageMessage,setSabotageMessage]=useState("");
const [,setPreparationChoices] = useState(emptyPreparationChoices);
const [serverPort, setServerPort] = useState<3000 | 3001>(3001);
  const [status, setStatus] = useState<ClientState["status"]>("DISCONNECTED");
  const [view, setView] = useState<GameView | null>(null);
  const [error, setError] = useState("");
  const socketRef = useRef<WebSocket | null>(null);
  const latestViewRef = useRef<GameView | null>(null);
  const viewSync=useRef(new AuthoritativeViewSync());
  const marketGuard = useRef(new MarketCommandGuard());
  const commandRecovery=useRef(new CommandRecovery());
  const [,setRecoveryRevision]=useState(0);
  const refreshRecovery=()=>setRecoveryRevision(n=>n+1);
  const [marketPassPending, setMarketPassPending] = useState(false);
  const [marketMessage,setMarketMessage]=useState("");
  const [marketReceipt,setMarketReceipt]=useState<MarketReceipt|null>(null);
  const militaryGuard = useRef(new MilitaryCommandGuard());
  const [militaryPending, setMilitaryPending] = useState(false);
  const [militaryError, setMilitaryError] = useState("");
  const accusationGuard = useRef(new AccusationCommandGuard());
  const [accusationPending, setAccusationPending] = useState(false);
  const [windowError, setWindowError] = useState("");
  const truthGuard = useRef(new TruthCommandGuard());
  const [truthPending, setTruthPending] = useState(false);
  const [truthMessage, setTruthMessage] = useState("");
  const [powerMessage,setPowerMessage]=useState("");
  const [repairMessage,setRepairMessage]=useState("");
  const [coverMessage,setCoverMessage]=useState("");
  const [disinformationMessage,setDisinformationMessage]=useState("");
  const [generalMessage,setGeneralMessage]=useState("");
  // Each new step brings the reader back to what has to be decided.
  useEffect(()=>{setProfile("");window.scrollTo(0,0);setStageMessage("");if(view?.phase!=="MARKET"&&view?.phase!=="MILITARY_PROGRAMMING"){setMarketMessage("");setMarketReceipt(null);}},[view?.phase,view?.round]);
  useEffect(()=>{setCounterMessage("");},[view?.gameId,view?.round,connectedPlayerId]);
  useEffect(()=>{setWindowError("");},[view?.gameId,view?.round]);

  useEffect(() => {
    return () => {
      const socket=socketRef.current;
      socketRef.current=null;
      socket?.close();
    };
  }, []);

  // A reload comes straight back to the running game.
  useEffect(()=>{
    const seat=lobbyEnabled?seatMemory.current():null;
    if(seat?.started){setToken(seat.token);setPlayerId(seat.playerId);connectAs(seat.token,seat.playerId);}
  },[]);

function submitCommand(command: ClientCommand,draft?:MarketDraft) {
  const socket = socketRef.current;
  const currentView = latestViewRef.current;

  if (status!=="CONNECTED" || !socket || socket.readyState !== WebSocket.OPEN) {
    setError("Connexion au serveur indisponible.");
    return;
  }

  if (!currentView || !connectedPlayerId) {
    setError("Session joueur non prête.");
    return;
  }

  if(commandRecovery.current.hasPending())return;
  const accusationAction=isAccusationCommand(command);
  const strategistAction=isStrategistCommand(command);
  const truthAction=command.type==="SUBMIT_TRUTH";
  const sabotageAction=command.type==="SABOTEUR_MILITARY";
  if(sabotageAction){if(!militarySabotageCommand(currentView,connectedPlayerId,command.payload.targetPlayerId))return;setSabotageMessage("");}
  const replacementAction=command.type==="INTEL_OFFICER_REPLACE_MISSION";
  if(replacementAction){if(!missionReplacementCommand(currentView,command.payload.currentMissionId,command.payload.replacementMissionId))return;setReplacementMessage("");}
  const counterAction=command.type==="SPY_COUNTER_INTEL";
  if(counterAction){if(!spyCounterIntelCommand(currentView,command.payload.targetPlayerId))return;setCounterMessage("");}
  const clandestineAction=command.type==="SPY_CLANDESTINE_INTEL";
  if(clandestineAction){if(!spyClandestineCommand(currentView,connectedPlayerId,command.payload.targetPlayerId,command.payload.intelType))return;setClandestineMessage("");}
  const diplomatAction=command.type==="DIPLOMAT_PROTECT";
  if(diplomatAction){if(!diplomatCommand(currentView,command.payload.targetPlayerId))return;setDiplomatMessage("");}
  const stageAction=command.type==="SELECT_MISSIONS"||command.type==="PASS_PREPARATION";
  if(stageAction){const authorized=stageCommand(currentView,command.type==="SELECT_MISSIONS"?command.payload.missionIds:[]);if(!authorized||JSON.stringify(authorized)!==JSON.stringify(command))return;setStageMessage("");}
  const powerAction=isMarketPower(command);
  const repairAction=command.type==="REPAIR_SABOTAGE";
  const coverAction=command.type==="DOUBLE_AGENT_COVER";
  const disinformationAction=command.type==="DOUBLE_AGENT_DISINFORMATION";
  const generalAction=command.type==="GENERAL_ORDER";
  if(generalAction){const authorized=generalOrderCommand(currentView,command.payload.order);if(!authorized||JSON.stringify(authorized)!==JSON.stringify(command))return;setGeneralMessage("");}
  if(disinformationAction){const authorized=disinformationCommand(currentView,connectedPlayerId,command.payload.targetPlayerId,command.payload.intelType);if(!authorized||JSON.stringify(authorized)!==JSON.stringify(command))return;setDisinformationMessage("");}
  if(coverAction){const authorized=coverCommand(currentView,command.payload.intelType,command.payload.value);if(!authorized||JSON.stringify(authorized)!==JSON.stringify(command))return;setCoverMessage("");}
  if(repairAction){if(!repairCommand(currentView,command.payload.stackId))return;setRepairMessage("");}
  if(powerAction){
    const target="cardInstanceId" in command.payload?command.payload.cardInstanceId:"targetPlayerId" in command.payload?command.payload.targetPlayerId:"";
    if(!marketPowerCommand(currentView,connectedPlayerId,command.type as import("../../../packages/protocol/src/index").MarketPowerKind,target??""))return;
    setPowerMessage("");
  }
  const commandId = crypto.randomUUID();
  const marketAction = command.type === "PASS_MARKET"||command.type === "PURCHASE_MARKET";
  const militaryCommand = command.type === "PROGRAM_MILITARY"||command.type==="SOLDIER_BOOSTED_ATTACK";
  if (command.type === "SUBMIT_TRUTH") {
    if (!truthGuard.current.claim(currentView, connectedPlayerId, commandId, command)) return;
    setTruthPending(true); setTruthMessage("");
  }
  if (isWindowCommand(command)) {
    if (!accusationGuard.current.claim(currentView, connectedPlayerId, commandId, command)) return;
    setAccusationPending(true);
    setWindowError("");
  }
  if (militaryCommand) {
    if (!militaryGuard.current.claim(currentView, connectedPlayerId, commandId, command)) return;
    setMilitaryPending(true);
    setMilitaryError("");
  }
  if (marketAction) {
    if(commandRecovery.current.hasPending())return;
    if (!marketGuard.current.claim(currentView, connectedPlayerId, commandId,command,draft)) return;
    setMarketPassPending(true);
    setMarketMessage("");setMarketReceipt(null);
  }

  try {
    const state = {
      ...initialClientState,
      session: {
        gameId: currentView.gameId,
        playerId: connectedPlayerId,
        sessionToken: token.trim()
      },
      view: currentView
    };

    if(truthAction||strategistAction||accusationAction||counterAction||sabotageAction||replacementAction||clandestineAction||diplomatAction||stageAction||marketAction||powerAction||militaryCommand||repairAction||coverAction||disinformationAction||generalAction){sendRecoverableCommand(socket,state,commandId,command,commandRecovery.current);refreshRecovery();}
    else sendCommand(socket, state, commandId, command);
    setError("");
  } catch {
    if (command.type === "SUBMIT_TRUTH") {
      commandRecovery.current.markUncertain();refreshRecovery();
      setTruthMessage("Résultat incertain. Resynchronisez puis récupérez la demande originale.");
    }
    if(accusationAction||strategistAction){
      commandRecovery.current.markUncertain();refreshRecovery();
      setWindowError("Résultat incertain. Resynchronisez puis récupérez la demande originale.");
    } else if (isWindowCommand(command)) {
      accusationGuard.current.settle(commandId, false);
      setAccusationPending(false);
      setWindowError("Envoi impossible. Vérifiez votre connexion avant de réessayer.");
    }
    if (militaryCommand) {
      commandRecovery.current.markUncertain();refreshRecovery();
      setMilitaryPending(true);
      setMilitaryError("Résultat incertain. Resynchronisez puis récupérez explicitement la demande originale.");
    }
    if (marketAction) {
      marketGuard.current.markUncertain();
      commandRecovery.current.markUncertain();refreshRecovery();
      setMarketMessage("Résultat de l’envoi incertain. Reconnectez-vous pour vérifier l’état du serveur. Aucune nouvelle action ne sera envoyée automatiquement.");
    }
    if(powerAction){commandRecovery.current.markUncertain();refreshRecovery();setPowerMessage("Envoi incertain. Resynchronisez puis récupérez explicitement la demande originale.");}
    if(repairAction){commandRecovery.current.markUncertain();refreshRecovery();setRepairMessage("Réparation incertaine. Resynchronisez puis récupérez la demande originale.");}
    if(coverAction){commandRecovery.current.markUncertain();refreshRecovery();setCoverMessage("Résultat incertain. Resynchronisez puis récupérez la demande originale.");}
    if(disinformationAction){commandRecovery.current.markUncertain();refreshRecovery();setDisinformationMessage("Résultat incertain. Resynchronisez puis récupérez la demande originale.");}
    if(sabotageAction){commandRecovery.current.markUncertain();refreshRecovery();setSabotageMessage("Envoi incertain. Resynchronisez puis récupérez la demande originale.");}
    if(replacementAction){commandRecovery.current.markUncertain();refreshRecovery();setReplacementMessage("Envoi incertain. Resynchronisez puis récupérez la demande originale.");}
    if(counterAction){commandRecovery.current.markUncertain();refreshRecovery();setCounterMessage("Envoi incertain. Resynchronisez puis récupérez la demande originale.");}
    if(clandestineAction){commandRecovery.current.markUncertain();refreshRecovery();setClandestineMessage("Envoi incertain. Resynchronisez puis récupérez la demande originale.");}
    if(diplomatAction){commandRecovery.current.markUncertain();refreshRecovery();setDiplomatMessage("Envoi incertain. Resynchronisez puis récupérez la demande originale.");}
    if(stageAction){commandRecovery.current.markUncertain();refreshRecovery();setStageMessage("Résultat incertain. Resynchronisez puis récupérez explicitement la demande originale.");}
    if(generalAction){commandRecovery.current.markUncertain();refreshRecovery();setGeneralMessage("Résultat incertain. Resynchronisez puis récupérez la demande originale.");}
    setError("Impossible d'envoyer la commande.");
  }
}
function recoverMarketCommand(){
  const socket=socketRef.current;
  if(status!=="CONNECTED"||!socket||socket.readyState!==WebSocket.OPEN){setMarketMessage("Reconnectez-vous pour récupérer la demande originale.");return;}
  try{
    if(commandRecovery.current.recover(socket,latestViewRef.current,connectedPlayerId)){
      setMarketPassPending(true);setMarketMessage("Demande originale retransmise explicitement. Attente de la confirmation du serveur.");refreshRecovery();
    }
  }catch{
    marketGuard.current.markUncertain();refreshRecovery();
    setMarketMessage("Nouvel envoi incertain. La demande originale est conservée, sans tentative automatique.");
  }
}
  const connect=()=>connectAs(token,playerId);
  function leaveGame(){
    const socket=socketRef.current;
    socketRef.current=null;latestViewRef.current=null;
    seatMemory.clear(view?.phase==="GAME_ENDED");
    setProfile("");setMenu(false);setHelp(false);setTalkTo(null);setTalk(null);setView(null);setToken("");setPlayerId("");setConnectedPlayerId("");setError("");setTokenForm(false);setStatus("DISCONNECTED");
    socket?.close();
  }
  function connectAs(rawToken:string,rawPlayerId:string) {
    const cleanToken = rawToken.trim();

    if (!cleanToken) {
      setError("Saisis ton jeton de session.");
      return;
    }
const cleanPlayerId = rawPlayerId.trim();

if (!cleanPlayerId) {
  setError("Saisis ton identifiant de joueur.");
  return;
}

if (!/^player-[1-9]$/.test(cleanPlayerId)) {
  setError("Identifiant attendu : player-1 à player-9.");
  return;
}

    const previousSocket=socketRef.current;
    socketRef.current=null;
    const connectionEndpoint=websocketEndpoint(endpointConfig,serverPort);
    const connectionEpoch=viewSync.current.begin(cleanPlayerId,connectionEndpoint);
    previousSocket?.close();
    setPowerMessage("");
    setSabotageMessage("");
    setDiplomatMessage("");
    setCounterMessage("");
    setClandestineMessage("");
    setReplacementMessage("");
    setRepairMessage("");
    truthGuard.current.reset(); setTruthPending(false); setTruthMessage("");
    setPreparationChoices(emptyPreparationChoices());
    setStageMessage("");
setConnectedPlayerId("");
    marketGuard.current.markUncertain();
    commandRecovery.current.markUncertain();
    marketGuard.current.bindSession(JSON.stringify([cleanPlayerId,connectionEndpoint]));
    commandRecovery.current.bindSession(JSON.stringify([cleanPlayerId,connectionEndpoint]));refreshRecovery();
    setMarketReceipt(null);
    setMarketMessage(commandRecovery.current.hasPending()?"Demande originale conservée. Après synchronisation, vous pourrez demander explicitement sa récupération.":"");
    accusationGuard.current.reset();
    setAccusationPending(false);
    setWindowError("");
    militaryGuard.current.reset();
    setMilitaryPending(false);
    setMilitaryError("");
    setMarketPassPending(marketGuard.current.isPending()||commandRecovery.current.hasPending());
    latestViewRef.current = null;

    setError("");
    setView(null);setTalk(null);
    setStatus("CONNECTING");

    const attempt=createSessionConnection(connectionEndpoint,cleanToken,url=>new WebSocket(url));
    if(attempt.status==="ERROR"){
      viewSync.current.end(connectionEpoch);
      setStatus("ERROR");
      setError(attempt.message);
      return;
    }
    const socket = attempt.socket;

    socketRef.current = socket;

   socket.onopen = () => {
  if (socketRef.current !== socket) return;
  if (!viewSync.current.isActive(connectionEpoch)) return;
  setConnectedPlayerId(cleanPlayerId);
  setStatus(current=>current==="CONNECTED"?current:"WAITING_VIEW");
};

    socket.onmessage = (event) => {
      if (socketRef.current !== socket || !viewSync.current.isActive(connectionEpoch)) return;
      try {
        const incoming:unknown=JSON.parse(event.data);
        if(isTalkMessage(incoming)){
          const message=incoming;
          if(latestViewRef.current&&message.gameId!==latestViewRef.current.gameId)return;
          if(message.type==="TALK_REFUSED")setTalkError(message.reason==="TOO_FAST"?"Trop de messages d’un coup. Attendez quelques secondes.":"Ce message n’a pas pu partir.");
          else{const received=message;setTalkError("");setTalk(known=>addTalk(known,received));}
          return;
        }
        const message=incoming as ServerMessage;
        if(isConnectionReplaced(message)){
          // Retire the exact epoch before closing. A late close/ACK cannot
          // replace this status or revive controls; no automatic reconnect.
          socketRef.current=null;viewSync.current.end(connectionEpoch);
          latestViewRef.current=null;
          marketGuard.current.markUncertain();commandRecovery.current.markUncertain();refreshRecovery();
          setStatus("REPLACED");
          setError("Connexion remplacée par un autre onglet. Session inactive. Reprenez volontairement la connexion pour récupérer toute demande en attente.");
          socket.close();return;
        }
        const received=viewSync.current.receive(connectionEpoch,message);
        if(received.status==="foreign"||received.status==="invalid")return;
        if(received.view){
          if(shouldResetPreparationChoices(latestViewRef.current,received.view)){setPreparationChoices(emptyPreparationChoices());setRepairMessage("");}
          latestViewRef.current=received.view;
          setView(received.view);
          setStatus("CONNECTED");
          commandRecovery.current.context(received.view,cleanPlayerId);refreshRecovery();
          if(truthGuard.current.observe(received.view,cleanPlayerId))setTruthPending(false);
          if(accusationGuard.current.observeAccusation(received.view,cleanPlayerId))setAccusationPending(false);
          if(accusationGuard.current.observeStrategist(received.view,cleanPlayerId))setAccusationPending(false);
          const uncertain=marketGuard.current.isUncertain();
          marketGuard.current.observe(received.view,cleanPlayerId);
          setMarketPassPending(marketGuard.current.isPending()||commandRecovery.current.hasPending());
          if(uncertain&&!marketGuard.current.isPending())setMarketMessage("Le tour est terminé. Le résultat de la demande reste à récupérer explicitement auprès du serveur.");
        }

        if (
          message.type === "GAME_VIEW" ||
          message.type === "RESYNC_REQUIRED"
        ) {
          if(received.status==="accepted")setError("");
        } else if (message.type === "COMMAND_RESULT") {
          const recoveryAction=commandRecovery.current.action();
          const truthRecovery=recoveryAction==="SUBMIT_TRUTH";
          const truthResult = !truthRecovery&&truthGuard.current.settle(message.result.commandId, message.result.ok);
          if (truthResult) {
            setTruthPending(false);
            if (received.status !== "stale") setTruthMessage(message.result.ok ? "" : truthError(message.result.message));
          }
          const accusationRecovery=recoveryAction==="SUBMIT_ACCUSATION"||recoveryAction==="PASS_ACCUSATION";
          const strategistRecovery=recoveryAction==="STRATEGIST_INTERVENE"||recoveryAction==="STRATEGIST_PASS";
          const windowRecovery=accusationRecovery||strategistRecovery;
          const windowResult = !windowRecovery&&accusationGuard.current.settle(message.result.commandId, message.result.ok);
          if (windowResult) {
            setAccusationPending(false);
            if(received.status!=="stale")setWindowError(message.result.ok ? "" : accusationError(message.result.message));
          }
          const militaryResult = militaryGuard.current.settle(message.result.commandId, message.result.ok);
          if (militaryResult) {
            setMilitaryPending(false);
            if(received.status!=="stale")setMilitaryError(message.result.ok ? "" : militaryErrorMessage(message.result.message));
          }
          const recovered=commandRecovery.current.settle(message.result);refreshRecovery();
          if(recovered)setMarketMessage("");
          if(recovered&&message.result.ok&&recoveryAction&&SPECIAL_POWERS.has(recoveryAction))announceRef.current({kind:"POWER"});
          if(recovered&&truthRecovery){
            truthGuard.current.settle(message.result.commandId,message.result.ok);setTruthPending(false);
            setMarketPassPending(marketGuard.current.isPending()||commandRecovery.current.hasPending());
            if(received.status!=="stale")setTruthMessage(message.result.ok?"Réponse de Vérité enregistrée.":truthError(message.result.code==="VERSION_CONFLICT"?"VERSION_CONFLICT":message.result.message));
          }
          if(recovered&&windowRecovery){
            accusationGuard.current.settle(message.result.commandId,message.result.ok);
            setAccusationPending(false);
            setMarketPassPending(marketGuard.current.isPending()||commandRecovery.current.hasPending());
            if(received.status!=="stale")setWindowError(message.result.ok?(strategistRecovery?"Décision d’intervention enregistrée.":"Décision d’accusation enregistrée."):accusationError(message.result.code==="VERSION_CONFLICT"?"VERSION_CONFLICT":message.result.message));
          }
          if(recovered&&recoveryAction==="SABOTEUR_MILITARY"){setMarketPassPending(marketGuard.current.isPending()||commandRecovery.current.hasPending());if(received.status!=="stale")setSabotageMessage(message.result.ok?"Tentative de sabotage acceptée.":militarySabotageError(message.result.code==="VERSION_CONFLICT"?"VERSION_CONFLICT":message.result.message));}
          if(recovered&&recoveryAction==="INTEL_OFFICER_REPLACE_MISSION"){setMarketPassPending(marketGuard.current.isPending()||commandRecovery.current.hasPending());if(received.status!=="stale")setReplacementMessage(message.result.ok?"Remplacement accepté.":missionReplacementError(message.result.code==="VERSION_CONFLICT"?"VERSION_CONFLICT":message.result.message));}
          if(recovered&&recoveryAction==="SPY_COUNTER_INTEL"){setMarketPassPending(marketGuard.current.isPending()||commandRecovery.current.hasPending());if(received.status!=="stale")setCounterMessage(message.result.ok?"Protection enregistrée.":spyCounterIntelError(message.result.code==="VERSION_CONFLICT"?"VERSION_CONFLICT":message.result.message));}
          if(recovered&&recoveryAction==="SPY_CLANDESTINE_INTEL"){setMarketPassPending(marketGuard.current.isPending()||commandRecovery.current.hasPending());if(received.status!=="stale")setClandestineMessage(message.result.ok?"Renseignement clandestin programmé par le serveur.":spyClandestineError(message.result.code==="VERSION_CONFLICT"?"VERSION_CONFLICT":message.result.message));}
          if(recovered&&recoveryAction==="DIPLOMAT_PROTECT"){setMarketPassPending(marketGuard.current.isPending()||commandRecovery.current.hasPending());if(received.status!=="stale")setDiplomatMessage(message.result.ok?"Protection acceptée.":diplomatError(message.result.code==="VERSION_CONFLICT"?"VERSION_CONFLICT":message.result.message));}
          if(recovered&&(recoveryAction==="SELECT_MISSIONS"||recoveryAction==="PASS_PREPARATION"))setMarketPassPending(marketGuard.current.isPending()||commandRecovery.current.hasPending());
          if(recovered&&(recoveryAction==="SELECT_MISSIONS"||recoveryAction==="PASS_PREPARATION")&&received.status!=="stale")setStageMessage(message.result.ok?"Décision acceptée.":stageError(message.result.code==="VERSION_CONFLICT"?"VERSION_CONFLICT":message.result.message));
          if(recovered&&recoveryAction==="REPAIR_SABOTAGE"&&received.status!=="stale")setRepairMessage(message.result.ok?"Réparation acceptée.":repairError(message.result.message));
          if(recovered&&recoveryAction==="DOUBLE_AGENT_COVER"&&received.status!=="stale")setCoverMessage(message.result.ok?"Couverture acceptée.":coverError(message.result.message));
          if(recovered&&recoveryAction==="DOUBLE_AGENT_DISINFORMATION"&&received.status!=="stale")setDisinformationMessage(message.result.ok?"Désinformation acceptée.":disinformationError(message.result.message));
          if(recovered&&recoveryAction==="GENERAL_ORDER"&&received.status!=="stale")setGeneralMessage(message.result.ok?"Ordre accepté et publié par le serveur.":generalOrderError(message.result.message));
          if(recovered&&(recoveryAction==="PROGRAM_MILITARY"||recoveryAction==="SOLDIER_BOOSTED_ATTACK")){
            setMarketPassPending(marketGuard.current.isPending()||commandRecovery.current.hasPending());
            setMilitaryPending(false);
            if(received.status!=="stale")setMilitaryError(message.result.ok?"":militaryErrorMessage(message.result.message));
          }
          if(recovered&&recoveryAction&&isMarketPower({type:recoveryAction} as ClientCommand)&&received.status!=="stale")setPowerMessage(message.result.ok?"C’est enregistré.":powerError(message.result.code==="VERSION_CONFLICT"?"VERSION_CONFLICT":message.result.message));
          const marketResult=recovered?marketGuard.current.settle(message.result.commandId,message.result.ok):null;
          if (marketResult) {
            setMarketPassPending(marketGuard.current.isPending()||commandRecovery.current.hasPending());
            if(marketResult.active||!marketGuard.current.isPending()){
              setMarketReceipt(marketResult.receipt);
              setMarketMessage(message.result.ok?(marketResult.purchase?"Achat réussi.":"Tour passé."):marketCommandError(message.result.message));
            }
          }
          if (!message.result.ok && received.status!=="stale") {
            setError(militaryResult || windowResult || truthResult || marketResult || (recovered&&(truthRecovery||windowRecovery||recoveryAction==="REPAIR_SABOTAGE"||recoveryAction==="DOUBLE_AGENT_COVER"||recoveryAction==="DOUBLE_AGENT_DISINFORMATION"||recoveryAction==="GENERAL_ORDER")) ? "" : message.result.message);
          }
        }
      } catch {
        setError("Message serveur illisible.");
        if(marketGuard.current.isPending()||commandRecovery.current.hasPending()){
          marketGuard.current.markUncertain();
          commandRecovery.current.markUncertain();refreshRecovery();
          setMarketMessage("Réponse illisible : résultat Marché incertain. Resynchronisez la connexion avant toute nouvelle action.");
        }
      }
    };

    socket.onerror = () => {
      if(socketRef.current!==socket||!viewSync.current.isActive(connectionEpoch))return;
      socketRef.current=null;viewSync.current.end(connectionEpoch);latestViewRef.current=null;
      setStatus("ERROR");
      setError("Impossible de communiquer avec le serveur.");
      if(marketGuard.current.isPending()||commandRecovery.current.hasPending()){
        marketGuard.current.markUncertain();
        commandRecovery.current.markUncertain();refreshRecovery();
        setMarketMessage("Erreur de connexion : résultat Marché incertain. Aucun nouvel envoi automatique.");
      }
      socket.close();
    };

    socket.onclose = (event) => {
      if (socketRef.current === socket) {
        viewSync.current.end(connectionEpoch);
        truthGuard.current.reset(); setTruthPending(false);
        setTruthMessage("Connexion interrompue. Reconnectez-vous pour restaurer l’état de votre réponse.");
        marketGuard.current.markUncertain();
        commandRecovery.current.markUncertain();refreshRecovery();
        setMarketMessage(commandRecovery.current.hasPending()?"Connexion interrompue : résultat Marché incertain. Reconnectez-vous ; aucun nouvel envoi automatique.":"");
        accusationGuard.current.reset();
        setAccusationPending(false);
        setWindowError("Connexion interrompue. Reconnectez-vous pour restaurer vos décisions.");
        militaryGuard.current.reset();
        setMilitaryPending(false);
        setMilitaryError("Connexion interrompue. Reconnectez-vous pour vérifier votre programmation auprès du serveur.");
        setMarketPassPending(marketGuard.current.isPending()||commandRecovery.current.hasPending());
        latestViewRef.current = null;
        setStatus("DISCONNECTED");
setConnectedPlayerId("");
        if (event.code === 1008) {
          setError("Jeton invalide ou accès refusé.");
        }
      }
    };
  }

  const [board,movePlayer]=useBoard(view,connectedPlayerId);
  const [power,setPower]=useState(""),[help,setHelp]=useState(false),[menu,setMenu]=useState(false),[trying,setTrying]=useState(false),[sheet,setSheet]=useState<""|"settings"|"shop">("");
  const world=useMemo(()=>({board,view,playerId:connectedPlayerId,power,setPower}),[board,view,connectedPlayerId,power]);
  const [sound,setSound]=useSound(!!view||trying);
  useEffect(()=>{if(sheet!=="settings")setTrying(false);},[sheet]);
  const leave=lobbyEnabled?{onLeave:leaveGame}:{};
  const [tutorial,openTutorial,closeTutorial]=useTutorial(lobbyEnabled);
  const [mapLook,setMapLook]=useMapLook();
  const [moment,closeMoment]=useRoundMoment(view,playCue);
  const [reveal,openReveal,closeReveal]=useFinalReveal(view,connectedPlayerId);
  const [arrival,announce]=useArrival(view,moment!==null);
  announceRef.current=announce;
  const [roleOpen,openRole,closeRole]=useRoleDialog(view,connectedPlayerId);
  useEffect(()=>{if(arrival)playCue(arrival.kind);},[arrival]);
  useEffect(()=>{setPower("");},[view?.gameId,view?.round,view?.phase]);
  const settled=status==="CONNECTED"&&!marketGuard.current.isPending()&&!commandRecovery.current.hasPending();
  return (
    <main className={`shell${view?" shell-game":" shell-home"}`} data-step={view?stepOf(view).id:undefined}>
      {!view&&<div className="home-map" aria-hidden="true"/>}
      {!view&&sheet==="settings"&&<SettingsDialog prefs={sound} onPrefs={p=>{if(p.music&&(p.track!==sound.track||!sound.music))setTrying(true);setSound(p);}} onHelp={()=>{setSheet("");setHelp(true);}} onTutorial={()=>{setSheet("");openTutorial();}} onClose={()=>setSheet(s=>s==="settings"?"":s)}/>}
      {!view&&sheet==="shop"&&<ShopDialog map={mapLook} onMap={setMapLook} onClose={()=>setSheet("")}/>}
      {!view&&tutorial&&<Tutorial onClose={closeTutorial}/>}
      {!view&&help&&<HelpDialog view={null} prefs={sound} onPrefs={setSound} onClose={()=>setHelp(false)}/>}
      {view&&reveal&&<FinalReveal view={view} playerId={connectedPlayerId} onClose={closeReveal} onCue={playCue}/>}
      {view&&<RoundMoment view={view} round={moment} onClose={closeMoment}/>}
      <Arrival event={arrival} step={view?stepOf(view):undefined}/>
      <header className="topbar">
        {view?<ProfileButton view={view} onOpen={()=>setProfile(connectedPlayerId)}/>:<Brand/>}
        {view&&<RoundTrack view={view}/>}
        {/* In the sticky bar: the time left stays visible while scrolling and on every tab. */}
        <div className="topbar-side">
          {view&&<DecisionClock view={view}/>}
          {(view||tokenForm||status!=="DISCONNECTED")&&<span role="status" className={settled?"connection connection-ok":"connection"}>{connectionStatusLabel(status)}</span>}
          {view&&!settled&&<button type="button" disabled={status==="CONNECTING"} onClick={connect}>
            {status==="CONNECTING"?"Reconnexion…":"Resynchroniser la connexion"}
          </button>}
        </div>
      </header>

      {!view ? (status==="WAITING_VIEW" ? <>
        <ConnectionWaitingPanel pending={commandRecovery.current.hasPending()} onRetry={connect} {...leave}/>
        {error&&<p role="alert">Une réponse exploitable n’a pas été reçue. Vous pouvez relancer la connexion.</p>}
      </> : !tokenForm ? <LobbyScreen api={lobby} memory={seatMemory} connecting={status==="CONNECTING"} connectionError={error} onToken={()=>{setError("");setTokenForm(true);}} onSettings={()=>setSheet("settings")} onShop={()=>setSheet("shop")}
        onPlay={seat=>{setToken(seat.token);setPlayerId(seat.playerId);connectAs(seat.token,seat.playerId);}}/> :
        <section className="panel main" style={{ marginTop: 16 }}>
          <div className="phase">Accès sécurisé</div>
          <h1>Rejoindre la partie</h1>

          {endpointConfig.isolated?<p>Environnement isolé · {endpointConfig.url}</p>:<><label htmlFor="server-port">
            Environnement de jeu
          </label>

          <select
            id="server-port"
            value={serverPort}
            disabled={status === "CONNECTING"}
            onChange={(event) => {
              setServerPort(Number(event.target.value) as 3000 | 3001);
              setToken("");
              setError("");
            }}
          >
            <option value={3001}>
              Partie de test — Agent Double (port 3001)
            </option>
            <option value={3000}>
              Partie principale (port 3000)
            </option>
          </select></>}
          <p>Entre le jeton attribué à ton joueur par le serveur A.N.T.</p>
<label
  htmlFor="player-id"
  style={{ display: "block", marginBottom: 8 }}
>
  Identifiant du joueur
</label>

<input
  id="player-id"
  type="text"
  value={playerId}
  onChange={(event) => setPlayerId(event.target.value)}
  placeholder="Exemple : player-3"
  autoComplete="off"
  style={{
    width: "100%",
    maxWidth: 450,
    padding: 12,
    marginBottom: 16,
    background: "#101512",
    color: "#f3efe5",
    border: "1px solid #394238",
    borderRadius: 8
  }}
/>
          <input
            type="password"
            value={token}
            onChange={(event) => setToken(event.target.value)}
            placeholder="Jeton de session"
            autoComplete="off"
            style={{
              width: "100%",
              maxWidth: 450,
              padding: 12,
              marginBottom: 16,
              background: "#101512",
              color: "#f3efe5",
              border: "1px solid #394238",
              borderRadius: 8
            }}
          />

          <div className="actions">
            <button
              onClick={connect}
              disabled={status === "CONNECTING"}
            >
              {status === "CONNECTING"
                ? "Connexion..."
                : "Se connecter"}
            </button>
            {lobbyEnabled&&<button type="button" className="secondary" onClick={()=>{setError("");setTokenForm(false);}}>Retour à l’accueil</button>}
          </div>

          {error && <p style={{ color: "#f1a24a" }}>{error}</p>}
        </section>
      ) : (
        <WorldContext.Provider value={world}>
        <section className="grid" data-phase={view.phase} data-layout={SIDE_PHASES.has(view.phase)?"side":"dock"}>
          <Tools onHelp={()=>setHelp(true)} onMenu={()=>setMenu(true)}>{talk&&<TalkButton key={view.gameId} view={view} playerId={connectedPlayerId} talk={talk} open={!!talkTo} onOpen={to=>{setTalkError("");setTalkTo({to});}}/>}</Tools>
          {talk&&talkTo&&<TalkDialog view={view} playerId={connectedPlayerId} talk={talk} connected={status==="CONNECTED"} error={talkError} first={talkTo.to} onClose={()=>setTalkTo(null)}
            onSend={(to,say)=>{const socket=socketRef.current;setTalkError("");if(socket?.readyState===WebSocket.OPEN)socket.send(talkFrame(to,say));else setTalkError("Connexion au serveur indisponible.");}}/>}
          <WorldMap key={`carte:${view.gameId}:${connectedPlayerId}`} view={view} playerId={connectedPlayerId} board={board} onMove={movePlayer} onOpen={setProfile} picture={mapScene(mapLook).picture} wide={mapScene(mapLook).wide}/>
          <StepTab view={view} playerId={connectedPlayerId}/>
          <section className="panel main">
            <PhaseHeader view={view} connected={status==="CONNECTED"} pending={commandRecovery.current.hasPending()}/>
            <MarketResult view={view} playerId={connectedPlayerId} message={marketMessage} receipt={marketReceipt}/>
            <CommandRecoveryPanel pending={commandRecovery.current.hasPending()} uncertain={commandRecovery.current.isUncertain()} action={commandRecovery.current.action()}
              canRecover={status==="CONNECTED"&&commandRecovery.current.canRecover(view,connectedPlayerId)} onRecover={recoverMarketCommand}/>
            <FinalResultsPanel view={view} playerId={connectedPlayerId} onReplay={openReveal} {...leave}/>
            <TruthPanel view={view} playerId={connectedPlayerId} canSubmit={status === "CONNECTED" && !commandRecovery.current.hasPending() && truthGuard.current.canSubmit(view, connectedPlayerId)} pending={truthPending||commandRecovery.current.hasPending()} error={truthMessage} onSubmit={submitCommand}/>
            <AccusationPanel
              key={`accusation:${view.gameId}:${view.round}:${connectedPlayerId}`}
              view={view} playerId={connectedPlayerId} connected={status === "CONNECTED"}
              pending={accusationPending||commandRecovery.current.hasPending()} error={windowError}
              canSend={command => status === "CONNECTED" && !commandRecovery.current.hasPending() && accusationGuard.current.canSend(view, connectedPlayerId, command)}
              onSubmit={submitCommand}
            />
            <MilitaryPanel
              key={`${view.gameId}:${view.round}:${connectedPlayerId}`}
              view={view}
              playerId={connectedPlayerId}
              pending={militaryPending}
              error={militaryError}
              canProgram={status === "CONNECTED" && !commandRecovery.current.hasPending() && militaryGuard.current.canProgram(view, connectedPlayerId)}
              onSubmit={submitCommand}
            />
            {view.generalOrder&&!(view.own?.roleId==="GENERAL"&&view.phase==="PREPARATION")&&<GeneralOrderPanel key={JSON.stringify(["general",view.gameId,view.round,connectedPlayerId])} view={view} connected={status==="CONNECTED"} pending={commandRecovery.current.hasPending()} message={generalMessage} onSubmit={submitCommand}/>}
            {view.ownStacks?.some(s=>s.sabotaged)&&<RepairPanel key={JSON.stringify(["repair",view.gameId,view.round,connectedPlayerId])} view={view} connected={status==="CONNECTED"} pending={commandRecovery.current.hasPending()} message={repairMessage} onSubmit={submitCommand}/>}
            {/* Powers are used while preparing; at the market only what was planned is recalled. */}
            {view.own&&<PowerDrawer view={view} onRole={openRole}>
              {view.phase==="PREPARATION"&&<MilitarySabotagePanel key={JSON.stringify(["sabotage",view.gameId,view.round,connectedPlayerId])} view={view} playerId={connectedPlayerId} connected={status==="CONNECTED"} pending={commandRecovery.current.hasPending()} message={sabotageMessage} onSubmit={submitCommand}/>}
              {view.phase==="PREPARATION"&&<MissionReplacementPanel key={JSON.stringify(["replacement",view.gameId,view.round,connectedPlayerId])} view={view} connected={status==="CONNECTED"} pending={commandRecovery.current.hasPending()} message={replacementMessage} onSubmit={submitCommand}/>}
              {view.phase==="PREPARATION"&&<SpyClandestinePanel key={JSON.stringify(["clandestine",view.gameId,view.round,connectedPlayerId])} view={view} playerId={connectedPlayerId} connected={status==="CONNECTED"} pending={commandRecovery.current.hasPending()} message={clandestineMessage} onSubmit={submitCommand}/>}
              {view.phase==="PREPARATION"&&<DiplomatPanel key={JSON.stringify(["diplomat",view.gameId,view.round,connectedPlayerId])} view={view} connected={status==="CONNECTED"} pending={commandRecovery.current.hasPending()} message={diplomatMessage} onSubmit={submitCommand}/>}
              {view.phase==="PREPARATION"&&<CoverPanel key={JSON.stringify(["cover",view.gameId,view.round,connectedPlayerId])} view={view} connected={status==="CONNECTED"} pending={commandRecovery.current.hasPending()} message={coverMessage} onSubmit={submitCommand}/>}
              {view.phase==="PREPARATION"&&<DisinformationPanel key={JSON.stringify(["disinformation",view.gameId,view.round,connectedPlayerId])} view={view} playerId={connectedPlayerId} connected={status==="CONNECTED"} pending={commandRecovery.current.hasPending()} message={disinformationMessage} onSubmit={submitCommand}/>}
              {(view.phase==="PREPARATION"||view.phase==="MARKET"&&!!view.own?.marketPowers?.programming.length)&&<MarketPowersPanel key={JSON.stringify(["powers",view.gameId,view.round,connectedPlayerId])} view={view} playerId={connectedPlayerId} connected={status==="CONNECTED"} pending={commandRecovery.current.hasPending()} message={powerMessage} onSubmit={submitCommand}/>}
              {view.phase==="PREPARATION"&&<SpyCounterIntelPanel key={JSON.stringify(["protection",view.gameId,view.round,connectedPlayerId])} view={view} connected={status==="CONNECTED"} pending={commandRecovery.current.hasPending()} message={counterMessage} onSubmit={submitCommand}/>}
              {view.own.roleId==="GENERAL"&&view.phase==="PREPARATION"&&<GeneralOrderPanel key={JSON.stringify(["general",view.gameId,view.round,connectedPlayerId])} view={view} connected={status==="CONNECTED"} pending={commandRecovery.current.hasPending()} message={generalMessage} onSubmit={submitCommand}/>}
            </PowerDrawer>}
            <MarketPanel
              key={`market:${view.gameId}:${connectedPlayerId}`}
              view={view}
              syncState={status === "CONNECTING" ? "loading" : status === "CONNECTED" ? "ready" : "offline"}
              playerId={connectedPlayerId}
              pending={marketPassPending}
              canPass={status === "CONNECTED" && !commandRecovery.current.hasPending() && marketGuard.current.canAct(view, connectedPlayerId)}
              canPurchase={status === "CONNECTED" && !commandRecovery.current.hasPending() && marketGuard.current.canAct(view, connectedPlayerId)}
              onPurchase={draft=>{
                const command=purchaseMarketCommand(latestViewRef.current,connectedPlayerId,draft);
                if(!command){setMarketMessage("Préparation périmée ou incomplète. Vérifiez la carte et les piles dans la vue actualisée.");return;}
                submitCommand(command,draft);
              }}
              onPass={() => submitCommand({ type: "PASS_MARKET", payload: {} })}
            />
            {view.phase==="MISSION_DRAFT"&&<IdentityStrip view={view} onRole={openRole}/>}
            <StageDecisionPanel key={connectedPlayerId} view={view} connected={status==="CONNECTED"} pending={commandRecovery.current.hasPending()} message={stageMessage} onSubmit={submitCommand}/>
            <RoundResultsPanel view={view}/>
            {error && <p style={{ color: "#f1a24a" }}>{error}</p>}
            <p className="sr-only game-version">Version de partie : {view.gameVersion}</p>
          </section>
          {roleOpen&&<RoleDialog view={view} onClose={closeRole}/>}
          {menu&&<MenuDialog over={view.phase==="GAME_ENDED"} prefs={sound} onPrefs={setSound} {...leave} onClose={()=>setMenu(false)}/>}
          {help&&<HelpDialog view={view} prefs={sound} onPrefs={setSound} onClose={()=>setHelp(false)}/>}
          {profile&&<ProfileDialog key={profile} view={view} playerId={connectedPlayerId} id={profile} board={board} onMove={movePlayer} onClose={()=>setProfile("")} {...(talk&&view.phase!=="GAME_ENDED"?{onTalk:()=>{const to=profile;setProfile("");setTalkError("");setTalkTo({to});}}:{})}/>}
        </section>
        </WorldContext.Provider>
      )}
    </main>
  );
}

const root = document.getElementById("root");

if (!root) {
  throw new Error("Element #root introuvable");
}

createRoot(root).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
