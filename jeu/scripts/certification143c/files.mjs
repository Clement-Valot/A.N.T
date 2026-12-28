import {lstat,realpath,mkdir,writeFile,readFile} from 'node:fs/promises';
import {resolve,relative,sep,dirname} from 'node:path';
import {ROOT,inside,requireValue} from './policy.mjs';
// Refuse symlinks/junctions in project/output paths. Never traverse an unlisted subtree.
export async function checkedPath(base,target){
 base=resolve(base);target=resolve(target);requireValue(target===base||inside(base,target),'CERT_PATH_OUTSIDE_ROOT');
 requireValue((await realpath(base)).toLowerCase()===base.toLowerCase(),'CERT_ROOT_REDIRECTED');
 let at=base;for(const component of relative(base,target).split(sep).filter(Boolean)){
  at=resolve(at,component);const stat=await lstat(at);requireValue(!stat.isSymbolicLink(),'CERT_LINK_REFUSED');
  requireValue((await realpath(at)).toLowerCase()===at.toLowerCase(),'CERT_PATH_REDIRECTED');
 }
 return target;
}
export async function makeDirectory(base,target){
 requireValue(inside(base,target),'CERT_DIRECTORY_OUTSIDE_ROOT');
 await checkedPath(base,dirname(target));await mkdir(target);await checkedPath(base,target);
}
export async function exclusiveJSON(base,target,value){
 await checkedPath(base,dirname(target));await writeFile(target,JSON.stringify(value,null,2)+'\n',{flag:'wx',mode:0o600});
}
export async function readJSON(base,target){await checkedPath(base,target);return JSON.parse(await readFile(target,'utf8'));}
export {ROOT};
