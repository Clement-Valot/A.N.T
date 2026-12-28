import {defineConfig} from '@playwright/test';
import {resolve} from 'node:path';
import {context} from './browser-support.mjs';
import {ROOT} from './policy.mjs';
const c=context();
export default defineConfig({
 testDir:resolve(ROOT,'tests/browser'),testMatch:'*.browser.mjs',workers:1,retries:0,timeout:120000,forbidOnly:true,
 reporter:[[resolve(ROOT,'scripts/certification143c/reporter.mjs')]],outputDir:resolve(c.stepDir,'results'),
 use:{browserName:'chromium',channel:'chrome',headless:true,trace:'off',video:'off',screenshot:'off',
  launchOptions:{args:['--disable-background-networking','--disable-component-update','--disable-sync','--no-first-run']}},
 projects:[{name:'desktop',use:{viewport:{width:1440,height:900}}},{name:'mobile',use:{viewport:{width:390,height:844}}}]
});
