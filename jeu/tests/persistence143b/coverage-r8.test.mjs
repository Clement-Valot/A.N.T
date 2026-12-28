// Static preparation coverage only. Never invokes scenario.run or a PG worker.
import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {scenarios,scenarioIds} from './scenarios-r8.mjs';
import {marketFixture,buyFixtureWeapon} from './fixtures-r8.mjs';
const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
describe('R8 executable preparation S01-S14 — not PG results',()=>{
 it('defines all fourteen scenarios independently of the declared ID list',()=>{
  const expected=['S01','S02','S03','S04','S05','S06','S07','S08','S09','S10','S11','S12','S13','S14'];
  expect(scenarioIds).toEqual(expected);expect(scenarios.map(s=>s.id)).toEqual(expected);
  const source=read('./scenarios-r8.mjs');
  for(const s of scenarios){
   expect(s.title.length).toBeGreaterThan(5);expect(typeof s.run).toBe('function');
   // Inspect original source: Vite legitimately renames imported assert in toString().
   const body=source.split(`{id:'${s.id}'`)[1].split("{id:'S")[0];expect(body).toMatch(/assert|denied|accepted/);
  }
 });
 it('forks real distinct workers, rejects missing authorizations and stops only own children',()=>{
  const runner=read('./run-r8.mjs');expect(runner).toContain('fork(');expect(runner).toContain("./worker-r8.mjs");
  for(const gate of ['ANT_143B_PG_TEST_AUTHORIZATION','ANT_143B_TEST_DDL_AUTHORIZATION','ANT_143B_TARGET_PROOF_FILE','--authorized-pg-test'])expect(runner).toContain(gate);
  expect(runner).toContain('p.kill()');expect(runner).not.toMatch(/pg_ctl|initdb|DROP DATABASE|ExecutionPolicy/);
  const worker=read('./worker-r8.mjs');expect(worker).toContain('new Client({host:c.host,port:c.port,database:c.database,user:c.user,password:c.password');expect(worker).not.toContain('new Client({...c');
 });
 it('prepares real kill and commit barriers instead of a mock crash',()=>{
  const crash=scenarios.find(s=>s.id==='S04').run.toString();expect(crash).toContain('a.kill()');expect(crash).toContain('await barrier');expect(crash).toContain("fault:'lostAck'");
  expect(read('./worker-r8.mjs')).toContain('await client.query(sql,[...p])');
 });
 it('prepares real service expirations and restrictive role/ACL attacks',()=>{
  expect(read('./worker-r8.mjs')).toContain('ownedSystemActions(owned,clock).expireDeadline');
  expect(scenarios.find(s=>s.id==='S03').run.toString()).toContain("'copy'");
  expect(scenarios.find(s=>s.id==='S14').run.toString()).toContain('aclexplode');
 });
 it('uses an independently checked economic fixture, not a version-only purchase substitute',()=>{
  const g=marketFixture('local-only-r8');const bought=buyFixtureWeapon(g);
  expect(g.players.p1.resources.coins).toBe(4);expect(bought.players.p1.resources.coins).toBe(3);
  expect(bought.players.p1.stacks[0].cardInstanceIds).toEqual(['c#1','w#1']);expect(bought.players.p1.private.score.cardsPM).toBe(3);
 });
});
