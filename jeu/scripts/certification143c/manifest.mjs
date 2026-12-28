import {readFile,stat,readdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {ROOT,requireValue} from './policy.mjs';
import {checkedPath} from './files.mjs';
export async function sourceManifest(){
 const list=JSON.parse(await readFile(await checkedPath(ROOT,resolve(ROOT,'scripts/certification143c/sources.json')),'utf8'));
 requireValue(Array.isArray(list)&&list.length>0&&new Set(list).size===list.length,'CERT_SOURCE_LIST_INVALID');
 // TypeScript includes these five source directories by wildcard. Refuse an unlisted addition, without reading its contents.
 for(const directory of ['apps/client/src','apps/server/src','packages/game-core/src','packages/game-data/src','packages/protocol/src']){
  for(const entry of await readdir(await checkedPath(ROOT,resolve(ROOT,directory)),{withFileTypes:true})){
   requireValue(!entry.isDirectory()&&!entry.isSymbolicLink(),'CERT_SOURCE_DIRECTORY_CHANGED');
   if(/\.(?:ts|tsx|mjs|css|html|json)$/.test(entry.name))requireValue(list.includes(directory+'/'+entry.name),'CERT_UNLISTED_SOURCE');
  }
 }
 const files=[];
 for(const name of [...list].sort()){
  requireValue(typeof name==='string'&&/^[A-Za-z0-9_.\/-]+$/.test(name)&&!name.includes('..')&&!name.includes('\\')&&!name.startsWith('/')&&/^(?:apps\/(?:client|server)\/|packages\/(?:game-core|game-data|protocol)\/|scripts\/|tests\/browser\/|(?:package\.json|pnpm-lock\.yaml|pnpm-workspace\.yaml|tsconfig(?:\.base)?\.json|playwright\.config\.mjs)$)/.test(name),'CERT_SOURCE_NAME_REFUSED');
  requireValue(!/(?:^|\/)(?:node_modules|artifacts|\.env[^/]*|secrets|credentials)(?:\/|$)/i.test(name)&&!name.includes('authorization.local'),'CERT_PRIVATE_SOURCE_REFUSED');
  let path;try{path=await checkedPath(ROOT,resolve(ROOT,name));}catch(error){if(error.code==='ENOENT'){const missing=Error('CERT_EXPECTED_SOURCE_MISSING');missing.certificationCode='CERT_EXPECTED_SOURCE_MISSING';missing.source=name;throw missing;}throw error;}
  const before=await stat(path);requireValue(before.isFile(),'CERT_SOURCE_NOT_FILE');
  const data=await readFile(path);const after=await stat(path);requireValue(before.size===after.size&&before.mtimeMs===after.mtimeMs,'CERT_SOURCE_CHANGED_DURING_READ');
  files.push({path:name,bytes:data.length,sha256:createHash('sha256').update(data).digest('hex')});
 }
 return {schema:1,scope:'explicit-source-list; installed dependency tree not hashed',files};
}
export function sameManifest(a,b){return JSON.stringify(a)===JSON.stringify(b);}
