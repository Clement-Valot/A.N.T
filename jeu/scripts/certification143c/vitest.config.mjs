import {resolve} from 'node:path';
import {ROOT,runPath,requireValue} from './policy.mjs';
const directory=runPath(process.env.ANT_CERT_RUN_ID),step=process.env.ANT_CERT_STEP;
requireValue(directory===process.env.ANT_CERT_RUN_DIR&&/^K0[1-7]$/.test(step),'CERT_CONFIG_CONTEXT_REQUIRED');
export default {
 root:ROOT,envDir:false,cacheDir:resolve(directory,step,'cache'),
 test:{maxWorkers:1,fileParallelism:false,watch:false,passWithNoTests:false,allowOnly:false,
  reporters:['default'],silent:true,exclude:['**/node_modules/**','**/artifacts/**']}
};
