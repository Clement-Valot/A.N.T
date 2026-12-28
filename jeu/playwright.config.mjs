import {defineConfig} from '@playwright/test';
// C5: the eight certification drivers require the dedicated guarded configuration.
const certificationDrivers=["campaigns141z.browser.mjs","expirations142.browser.mjs","stage.browser.mjs","military.browser.mjs","mechanic.browser.mjs","counter-intel.browser.mjs","strategist.browser.mjs","revoked-tab.browser.mjs"];
if(process.argv.some(arg=>certificationDrivers.some(file=>arg.replaceAll('\\','/').endsWith(file))))throw Error('CERTIFICATION_USE_DEDICATED_CONFIG');
export default defineConfig({
  testDir:'./tests/browser',testMatch:'*.browser.mjs',workers:1,retries:0,timeout:120000,
  reporter:'line',outputDir:'artifacts/step130/results',
  use:{browserName:'chromium',channel:'chrome',headless:true,trace:'off',video:'off',screenshot:'off'},
  projects:[{name:'desktop',use:{viewport:{width:1440,height:900}}},{name:'mobile',use:{viewport:{width:390,height:844}}}]
});
