// Real-browser layout check (optional; needs Playwright + Chromium installed): node tests/layout.browser.js
const {chromium}=require('playwright');const path=require('path');const URL='file://'+path.resolve(__dirname,'../app/index.html');
let pass=0,fail=0;const ok=(n,c)=>{c?pass++:fail++;console.log((c?'PASS ':'FAIL ')+n)};
(async()=>{const b=await chromium.launch();
for(const [n,w,h] of [['iPhone SE 320',320,568],['iPhone 390',390,844],['iPad 768',768,1024],['Desktop 1280',1280,800]])for(const scheme of ['light','dark']){
 const ctx=await b.newContext({viewport:{width:w,height:h},colorScheme:scheme,timezoneId:'America/New_York'}),p=await ctx.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));;await ctx.addInitScript(()=>{try{localStorage.setItem('mpc-mode','auto')}catch{}})
 await ctx.route('**/config.js',r=>r.abort());   // this loop tests the single-device screens; cloud screens are checked below
 await p.goto(URL);await p.waitForSelector('.dog');const tag=`${n} ${scheme}: `;
 ok(tag+'no horizontal scroll',!await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth));
 ok(tag+'every control is at least 44px tall',!(await p.evaluate(()=>[...document.querySelectorAll('button,select,input,textarea')].filter(e=>e.offsetParent&&e.getBoundingClientRect().height<44).length)));
 await p.click('.dog:has-text("Willow")');await p.click('.act:has-text("Feed")');
 ok(tag+'logging sheet fits the screen',await p.evaluate(()=>{const r=document.querySelector('dialog').getBoundingClientRect();return r.bottom<=innerHeight+1&&r.width<=innerWidth}));
 await p.click('.chip:has-text("Ate most")');await p.waitForSelector('#toast:not([hidden])');
 ok(tag+'confirmation toast clears the navigation bar',await p.evaluate(()=>{const t=document.querySelector('#toast').getBoundingClientRect(),nv=document.querySelector('nav').getBoundingClientRect();return t.bottom<=nv.top+1&&t.left>=0&&t.right<=innerWidth}));
 for(const tab of ['History','More']){await p.click(`nav button:has-text("${tab}")`);ok(tag+tab+' has no horizontal scroll',!await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth))}
 ok(tag+'no script errors',errs.length===0);await ctx.close()}

// Cloud-mode screens that need no network: sign-in and the guest code form.
for(const [n,w,h] of [['iPhone SE 320',320,568],['iPhone 390',390,844],['Desktop 1280',1280,800]])for(const scheme of ['light','dark']){
 const ctx=await b.newContext({viewport:{width:w,height:h},colorScheme:scheme}),p=await ctx.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));;await ctx.addInitScript(()=>{try{localStorage.setItem('mpc-mode','auto')}catch{}})
 await ctx.route('**/supabase.co/**',r=>r.abort());await p.goto(URL);await p.waitForSelector('#em');
 for(const [screen,go] of [['sign-in',async()=>{}],['guest form',async()=>{await p.click('button:has-text("Have a guest code")');await p.waitForSelector('#gc')}]]){await go();const tag=`${n} ${scheme} ${screen}: `;
  ok(tag+'no horizontal scroll',!await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth));
  ok(tag+'every control is at least 44px tall',!(await p.evaluate(()=>[...document.querySelectorAll('button,select,input,textarea')].filter(e=>e.offsetParent&&e.getBoundingClientRect().height<44).length)));
  ok(tag+'navigation hidden',await p.evaluate(()=>document.querySelector('nav').hidden))}
 ok(`${n} ${scheme} guest screens: no JS errors`,errs.length===0);await ctx.close()}

// Home (with the day-check card) and Trends, with data, on small and large screens.
const seed=(()=>{const T=Date.now(),H=36e5,mk=(dog,act,outcome,hrsAgo,i)=>({id:'x'+i,batch:'b'+i,dog,act,outcome,notes:'',who:'Kaleb',at:T-hrsAgo*H});let i=0,L=[];for(let d=0;d<20;d++){L.push(mk('gunner','Comfort',['Good day','Okay day','Bad day'][d%3],d*24+2,i++));L.push(mk('willow','Behavior',['Restless or pacing','Confused or lost','Seems normal'][d%3],d*24+5,i++));L.push(mk('huck','Mobility',['Stiff','Moving well','Slow to get up'][d%3],d*24+3,i++))}return L})();
for(const [n,w,h] of [['iPhone SE 320',320,568],['iPhone 390',390,844],['Desktop 1280',1280,800]])for(const scheme of ['light','dark']){
 const ctx=await b.newContext({viewport:{width:w,height:h},colorScheme:scheme,timezoneId:'America/New_York'}),p=await ctx.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));;await ctx.addInitScript(()=>{try{localStorage.setItem('mpc-mode','auto')}catch{}})
 await ctx.route('**/config.js',r=>r.abort());await p.addInitScript(l=>{localStorage.setItem('mpc-demo',JSON.stringify({log:l,who:'Kaleb'}))},seed);await p.goto(URL);await p.waitForSelector('.dayrow');
 for(const [screen,go] of [['Home day check',async()=>{}],['Trends',async()=>{await p.click('nav button:has-text("Trends")');await p.waitForSelector('.strip')}],['Trends 90 days',async()=>{await p.selectOption('#td','90');await p.waitForSelector('.strip')}]]){await go();const tag=`${n} ${scheme} ${screen}: `;
  ok(tag+'no horizontal scroll',!await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth));
  ok(tag+'every control is at least 44px tall',!(await p.evaluate(()=>[...document.querySelectorAll('button,select,input,textarea')].filter(e=>e.offsetParent&&e.getBoundingClientRect().height<44).length)));
  ok(tag+'nothing hidden behind the navigation bar at the end of the page',await p.evaluate(()=>{scrollTo(0,document.body.scrollHeight);const nb=document.querySelector('nav').getBoundingClientRect(),last=[...document.querySelectorAll('#v > *:last-child')].pop().getBoundingClientRect();return last.bottom<=nb.top+1}))}
 ok(`${n} ${scheme} tracking screens: no JS errors`,errs.length===0);await ctx.close()}
await b.close();console.log(`\n${pass} passed, ${fail} failed`);process.exit(fail?1:0)})();
