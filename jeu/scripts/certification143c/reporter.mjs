// No assertion values, token, URL, error stack, command payload, title or projection is emitted.
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {context} from './browser-support.mjs';
export default class CertificationReporter {
 constructor(){this.counts={passed:0,failed:0,timedOut:0,skipped:0,interrupted:0};this.errors=0;}
 onTestEnd(_test,result){if(Object.hasOwn(this.counts,result.status))this.counts[result.status]++;else this.errors++;}
 onError(){this.errors++;}
 onEnd(result){const c=context();writeFileSync(resolve(c.stepDir,'browser-result.json'),JSON.stringify({status:result.status,counts:this.counts,errors:this.errors}),{flag:'wx',mode:0o600});}
}
