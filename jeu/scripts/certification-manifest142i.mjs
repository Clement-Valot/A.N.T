// Read-only source inventory; writes only its explicitly named artifact output.
import {readdir,readFile,stat,mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve,relative,dirname,sep} from 'node:path';
const root=resolve(import.meta.dirname,'..');
const output=resolve(root,process.argv[2]??'');
if(!output.startsWith(resolve(root,'artifacts/step142I')+sep))throw Error('ARTIFACT_OUTPUT_REQUIRED');
const hash=b=>createHash('sha256').update(b).digest('hex');
const entries=[],excluded=[];
const generated=new Set(['node_modules','artifacts','test-results','playwright-report','coverage','dist','build','.vite','.cache','.git']);
const privateDirs=new Set(['.aws','.codex','.agents','secrets','credentials']);
async function walk(dir){
 for(const item of await readdir(dir,{withFileTypes:true})){
  const absolute=resolve(dir,item.name),path=relative(root,absolute).split(sep).join('/');
  let reason;
  if(item.isDirectory()&&generated.has(item.name))reason='generated/dependency/cache/VCS directory';
  else if(item.isDirectory()&&privateDirs.has(item.name))reason='private environment/tool directory';
  else if(/^\.env(?:\.|$)/i.test(item.name)||/\.(pem|key|pfx|p12)$/i.test(item.name))reason='environment or credential file';
  else if(/\.(log|tsbuildinfo|tmp|temp)$/i.test(item.name))reason='generated log/compiler cache/temporary file';
  else if(path==='docs/audits/CAMPAGNES-CERTIFICATION-FINALE-142I.md')reason='generated report for this execution, no runtime input';
  if(reason){excluded.push({path,reason});continue;}
  if(item.isSymbolicLink())throw Error('UNCLASSIFIED_SYMLINK:'+path);
  if(item.isDirectory()){await walk(absolute);continue;}
  if(!item.isFile())throw Error('UNCLASSIFIED_FILE:'+path);
  const before=await stat(absolute),bytes=await readFile(absolute),after=await stat(absolute);
  if(before.size!==after.size||before.mtimeMs!==after.mtimeMs||bytes.length!==after.size)throw Error('FILE_CHANGED_DURING_HASH:'+path);
  entries.push({path,size:bytes.length,sha256:hash(bytes)});
 }
}
await walk(root);
const order=(a,b)=>a.path<b.path?-1:a.path>b.path?1:0;
entries.sort(order);excluded.sort(order);
const canonical=entries.map(e=>JSON.stringify([e.path,e.size,e.sha256])).join('\n')+'\n';
const manifest={format:'ANT-142I-SHA256-v1',createdAt:new Date().toISOString(),method:'SHA256(UTF8(JSON.stringify([path,size,lowercase_sha256]) per ordinal-sorted path, LF after every record including last, no BOM))',globalSha256:hash(Buffer.from(canonical,'utf8')),fileCount:entries.length,totalBytes:entries.reduce((n,e)=>n+e.size,0),git:{commit:'INDISPONIBLE',branch:'INDISPONIBLE',historicalDiff:'INDISPONIBLE'},entries,excluded};
await mkdir(dirname(output),{recursive:true});
await writeFile(output,JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({manifest:relative(root,output),files:manifest.fileCount,globalSha256:manifest.globalSha256,exclusions:excluded.length}));
