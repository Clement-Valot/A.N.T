// Future K03 extension. Real loopback closure, NOT a forced ws.send callback/plugin error.
import {it,expect,vi} from 'vitest';
import {createIsolatedServer} from '../../apps/server/src/isolated-server.ts';
import {ControlledClock,schedulerEnv,schedulerEntropy} from '../../apps/server/src/scheduler-test.fixture.ts';
import {runPath,requireValue} from '../../scripts/certification143c/policy.mjs';
vi.mock('pg',()=>{throw Error('POSTGRES_FORBIDDEN');});
async function until(check){const end=Date.now()+5000;while(!check()){if(Date.now()>end)throw Error('CERT_WS_WAIT_TIMEOUT');await new Promise(r=>setTimeout(r,5));}}
async function bounded(p){let timer;try{return await Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('CERT_WS_CLEANUP_TIMEOUT')),5000);})]);}finally{clearTimeout(timer);}}
class Client {
 constructor(address,credential){
  this.view=null;this.receipts=[];this.errors=0;this.closes=0;
  this.socket=new WebSocket(address.replace('http:','ws:')+'/ws?token='+encodeURIComponent(credential.token));
  this.socket.addEventListener('error',()=>this.errors++);
  this.socket.addEventListener('close',()=>this.closes++);
  this.socket.addEventListener('message',event=>{const m=JSON.parse(String(event.data));if(m.type==='COMMAND_RESULT')this.receipts.push(m.result);const v=m.type==='COMMAND_RESULT'?m.result.view:m.view;if(v)this.view=v;});
 }
 async ready(){await until(()=>this.view!==null);}
 async send(envelope){const offset=this.receipts.length;this.socket.send(JSON.stringify(envelope));await until(()=>this.receipts.slice(offset).some(r=>r.commandId===envelope.commandId));return this.receipts.slice(offset).find(r=>r.commandId===envelope.commandId);}
 async close(){if(this.socket.readyState===WebSocket.CLOSED)return;const done=new Promise(r=>this.socket.addEventListener('close',r,{once:true}));this.socket.close();await bounded(done);}
}
it('143C real recipient disconnect preserves commit, healthy sockets, replay, replacement and scheduler',async()=>{
 requireValue(process.env.ANT_CERT_STEP==='K03'&&process.env.ANT_CERT_RUN_DIR===runPath(process.env.ANT_CERT_RUN_ID),'CERT_NETWORK_AUTHORIZATION_CONTEXT_REQUIRED');
 const clock=new ControlledClock(),clients=[];
 const h=await createIsolatedServer({...schedulerEnv,ANT_ISOLATED_SERVER_PORT:'3102',ANT_ISOLATED_CLIENT_PORT:'5174',ANT_ISOLATED_CATALOGUE:'official'},schedulerEntropy(),{launcher:'network-test',clock});
 try{
  const session=await h.createGame('isolated-browser-cert143c-network','official'),address=await h.listen(3102);
  const connect=async index=>{const c=new Client(address,session.credentials[index]);clients.push(c);await c.ready();return c;};
  const a=await connect(0),b=await connect(1),c=await connect(2);
  await until(()=>c.view.players.filter(p=>p.isConnected).length===3);
  await b.close();expect(b.closes).toBe(1); // An actual WebSocket close event, not a send double.
  await until(()=>c.view.players.find(p=>p.id===session.credentials[1].playerId)?.isConnected===false);
  const saved=await h.testing.snapshot(session.gameId),offered=a.view.own.missionDraft.offered;
  const personal=offered.filter(m=>m.scope==='PERSONAL');const pair=personal.length>=2?personal.slice(0,2):[personal[0],offered.find(m=>m.id!==personal[0].id)];
  const original={gameId:session.gameId,playerId:session.credentials[0].playerId,commandId:'cert143c-original',expectedGameVersion:saved.version,command:{type:'SELECT_MISSIONS',payload:{missionIds:pair.map(m=>m.id)}}};
  const ack=await a.send(original);expect(ack.ok).toBe(true);
  await until(()=>c.view.gameVersion>=ack.gameVersion);expect(c.closes).toBe(0);expect(c.errors).toBe(0);
  const a2=await connect(0); // Replacement while A's old physical socket is still alive.
  expect(await a.send({...original,commandId:'cert143c-old-probe'})).toMatchObject({ok:false,code:'UNAUTHORIZED',message:'CONNECTION_REPLACED'});
  await a.close();await h.testing.idle();
  const beforeReplay=await h.testing.snapshot(session.gameId);
  expect(await a2.send(original)).toMatchObject({ok:true,duplicate:true,commandId:original.commandId});
  expect(await h.testing.snapshot(session.gameId)).toEqual(beforeReplay);
  expect(beforeReplay.processedCommands.filter(id=>id===original.commandId)).toHaveLength(1);
  const b2=await connect(1);expect(b2.view.gameId).toBe(session.gameId);
  await clock.advance(90000,()=>h.testing.idle());await until(()=>c.view.phase==='PREPARATION');
  await clock.advance(30000,()=>h.testing.idle());await until(()=>c.view.phase==='MARKET');
  expect(a2.socket.readyState).toBe(WebSocket.OPEN);expect(b2.socket.readyState).toBe(WebSocket.OPEN);
  expect(h.schedulerDiagnostics().errors).toEqual([]);expect(c.errors).toBe(0);
 }finally{
  const closed=await Promise.allSettled(clients.map(c=>c.close()));await bounded(h.close());
  expect(closed.every(r=>r.status==='fulfilled')).toBe(true);expect(clock.tasks.size).toBe(0);
 }
},30000);
