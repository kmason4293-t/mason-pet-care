// Real-browser layout check (optional; needs Playwright + Chromium installed): node tests/layout.browser.js
const {chromium}=require('playwright');const path=require('path');const URL='file://'+path.resolve(__dirname,'../app/index.html');
let pass=0,fail=0;const ok=(n,c)=>{c?pass++:fail++;console.log((c?'PASS ':'FAIL ')+n)};
(async()=>{const b=await chromium.launch();
for(const [n,w,h] of [['iPhone SE 320',320,568],['iPhone 390',390,844],['iPad 768',768,1024],['Desktop 1280',1280,800]])for(const scheme of ['light','dark']){
 const ctx=await b.newContext({viewport:{width:w,height:h},colorScheme:scheme,timezoneId:'America/New_York'}),p=await ctx.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(URL);await p.waitForSelector('.dog');const tag=`${n} ${scheme}: `;
 ok(tag+'no horizontal scroll',!await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth));
 ok(tag+'every control is at least 44px tall',!(await p.evaluate(()=>[...document.querySelectorAll('button,select,input,textarea')].filter(e=>e.offsetParent&&e.getBoundingClientRect().height<44).length)));
 await p.click('.dog:has-text("Willow")');await p.click('.act:has-text("Feed")');
 ok(tag+'logging sheet fits the screen',await p.evaluate(()=>{const r=document.querySelector('dialog').getBoundingClientRect();return r.bottom<=innerHeight+1&&r.width<=innerWidth}));
 await p.click('.chip:has-text("Ate most")');await p.waitForSelector('#toast:not([hidden])');
 ok(tag+'confirmation toast clears the navigation bar',await p.evaluate(()=>{const t=document.querySelector('#toast').getBoundingClientRect(),nv=document.querySelector('nav').getBoundingClientRect();return t.bottom<=nv.top+1&&t.left>=0&&t.right<=innerWidth}));
 for(const tab of ['History','More']){await p.click(`nav button:has-text("${tab}")`);ok(tag+tab+' has no horizontal scroll',!await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth))}
 ok(tag+'no script errors',errs.length===0);await ctx.close()}
await b.close();console.log(`\n${pass} passed, ${fail} failed`);process.exit(fail?1:0)})();
