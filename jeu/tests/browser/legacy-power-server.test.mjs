// Dual purpose: ordinary memory regression under the full suite; attested
// network restoration fixture only when explicitly launched by Playwright.
import {it,expect} from 'vitest';
import {readFile,writeFile,access} from 'node:fs/promises';
import {join,resolve,sep} from 'node:path';
import {tmpdir} from 'node:os';
import {randomBytes,randomUUID} from 'node:crypto';
import {legacyPowerSnapshot} from '../../apps/server/src/market-powers-legacy.fixture.ts';
import {createIsolatedServer} from '../../apps/server/src/isolated-server.ts';
import {restoreOrCreateLocalTestGame} from '../../apps/server/src/local-test-game.ts';
import {ControlledClock,schedulerEnv} from '../../apps/server/src/scheduler-test.fixture.ts';

it('136B1 restores serialized legacy snapshots without inventing historical facts',async()=>{
 const directory=process.env.ANT_136B1_HANDOFF;
 if(directory&&!resolve(directory).startsWith(resolve(tmpdir())+sep+'ant-legacy136b1-'))throw new Error('INVALID_TEST_HANDOFF');
 const entropy={token:()=>randomBytes(24).toString('hex'),seed:()=>133,random:()=>0};
 const h=await createIsolatedServer(schedulerEnv,entropy,{launcher:directory?'network-test':'memory-test',clock:new ControlledClock()});
 try{
  const restored=[];
  for(const partial of [false,true]){
   const source=legacyPowerSnapshot('isolated-browser-legacy136b1-'+randomUUID(),partial);
   const raw=JSON.stringify(source.game);
   let snapshot;
   if(directory){
    const file=join(directory,partial?'partial.snapshot.json':'unavailable.snapshot.json');
    await writeFile(file,raw,{flag:'wx',mode:0o600});
    snapshot=JSON.parse(await readFile(file,'utf8'));
   }else snapshot=JSON.parse(raw);
   const loaded=restoreOrCreateLocalTestGame(snapshot.id,snapshot,'historical');
   expect(loaded.created).toBe(false);expect(loaded.game).toEqual(source.game);
   const sessions=await h.testing.restore(loaded.game);await h.testing.idle();
   const own=await h.view(snapshot.id,source.owner),sab=await h.view(snapshot.id,source.saboteur),other=await h.view(snapshot.id,source.opponent);
   for(const v of [own,sab]){
    expect(v.own.marketPowers.history.availability).toBe(partial?'PARTIAL':'UNAVAILABLE');
    expect(v.own.marketPowers.history.entries).toHaveLength(partial?1:0);
   }
   expect(other.own).not.toHaveProperty('marketPowers');
   expect(other.players.every(p=>!('private' in p)&&!('marketPowers' in p))).toBe(true);
   if(partial){
    expect(own.own.marketPowers.history.entries[0].result).toMatchObject({status:'APPLIED',reason:'PURCHASE',round:3,coinsSaved:1});
    expect(sab.own.marketPowers.history.entries[0].result).toBeNull();
   }else{
    expect(own.own.marketPowers.strategist.plannedCardInstanceId).toBe(source.card);
    expect(sab.own.marketPowers.saboteur.playerTargets).toHaveLength(1);
    expect(snapshot.players[source.owner].private).not.toHaveProperty('marketPowerHistory');
   }
   expect(await h.testing.snapshot(snapshot.id)).toEqual(snapshot);
   restored.push({partial,sessions,owner:source.owner,saboteur:source.saboteur,opponent:source.opponent,card:source.card});
  }
  if(directory){
   await h.listen(3102);
   await writeFile(join(directory,'ready.json'),JSON.stringify(restored),{flag:'wx',mode:0o600});
   const limit=Date.now()+90000;
   while(true){try{await access(join(directory,'stop'));break;}catch{if(Date.now()>limit)throw new Error('BROWSER_FIXTURE_STOP_TIMEOUT');await new Promise(r=>setTimeout(r,50));}}
  }
 }finally{await h.close();}
},100000);
