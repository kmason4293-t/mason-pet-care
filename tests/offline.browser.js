// End-to-end offline check in real Chromium: real app files, real service worker, real network switch.
// The backend is the in-memory mock (tests/mock-supabase.js) behind Playwright's request interception.
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');const {createServer}=require('./mock-supabase');
let pass=0,fail=0;const ok=(n,c)=>{c?pass++:fail++;console.log((c?'PASS ':'FAIL ')+n)};const wait=ms=>new Promise(r=>setTimeout(r,ms));
const root=path.resolve(__dirname,'../app'),MIME={'.html':'text/html','.js':'text/javascript','.png':'image/png','.webmanifest':'application/manifest+json'};
const web=http.createServer((q,r)=>{let f=path.join(root,q.url.split('?')[0]==='/'?'index.html':decodeURIComponent(q.url.split('?')[0]));if(!f.startsWith(root)||!fs.existsSync(f)){r.writeHead(404);r.end();return}r.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)});
(async()=>{await new Promise(r=>web.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+web.address().port+'/';
 const s=createServer();s.addUser('kaleb@example.test','correct horse battery');let net=true;
 const b=await chromium.launch(),ctx=await b.newContext({viewport:{width:390,height:844},timezoneId:'America/New_York',serviceWorkers:'allow'}),p=await ctx.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));
 const CORS={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'};
 await ctx.route(/supabase\.co/,async route=>{const q=route.request();if(q.method()==='OPTIONS'){await route.fulfill({status:204,headers:CORS});return}
  if(!net){await route.abort('internetdisconnected');return}
  const h=q.headers(),r=await s.fetch(q.url(),{method:q.method(),headers:{apikey:h.apikey,Authorization:h.authorization,Prefer:h.prefer,'Content-Type':h['content-type']},body:q.postData()||undefined});
  await route.fulfill({status:r.status,headers:{...CORS,'content-type':'application/json'},body:await r.text()})});
 await p.goto(base);await p.waitForSelector('#em');
 await p.fill('#em','kaleb@example.test');await p.fill('#pw','correct horse battery');await p.click('button:has-text("Sign in")');
 await p.waitForSelector('#hn');await p.fill('#mn','Kaleb');await p.click('button:has-text("Create household")');await p.waitForSelector('.dog');
 ok('signed in and household created through the real page',(await p.locator('.dog').count())===3);
 await p.evaluate(()=>navigator.serviceWorker.ready);await p.reload();await p.waitForSelector('.dog');
 ok('service worker controls the page after a reload',await p.evaluate(()=>!!navigator.serviceWorker.controller));
 // ---- go offline, log, see it queued
 net=false;await ctx.setOffline(true);
 await p.click('.dog:has-text("Willow")');await p.click('.act:has-text("Feed")');await p.click('.chip:has-text("Ate most")');
 await p.waitForFunction(()=>/saved on this phone/.test(document.querySelector('#toast').textContent));
 ok('offline: feeding is accepted and the phone says it kept it',true);
 ok('offline: a waiting banner is shown',/1 entry is waiting to send/.test(await p.locator('#v').innerText()));
 ok('offline: nothing reached the server',s.events.length===0);
 // ---- reload while offline (cold start from the service worker cache + saved dog list)
 await p.reload();await p.waitForSelector('.dog',{timeout:8000});
 ok('offline reload: the app opens from the phone and shows the dogs',(await p.locator('.dog').count())===3);
 ok('offline reload: the waiting entry survived',/1 entry is waiting to send/.test(await p.locator('#v').innerText()));
 ok('offline reload: told that the server cannot be reached',/Can.t reach the server/.test(await p.locator('#v').innerText()));
 await p.click('.dog:has-text("Gunner")');await p.click('.act:has-text("Water")');await p.click('.chip:has-text("Refilled")');
 await p.waitForFunction(()=>/waiting to send/.test(document.querySelector('#v').innerText)&&/2 entries/.test(document.querySelector('#v').innerText));
 ok('offline after reload: a second entry queues',true);
 // ---- back online
 net=true;await ctx.setOffline(false);
 await p.waitForFunction(()=>!/waiting to send/.test(document.querySelector('#v').innerText),null,{timeout:15000});
 ok('back online: both entries send by themselves and the banner clears',s.events.length===2&&!/Can.t reach/.test(await p.locator('#v').innerText()));
 ok('back online: each saved once, for the right dogs',new Set(s.events.map(e=>e.dog_id)).size===2&&s.events.every(e=>e.caregiver_id===s.users[0].id));
 ok('nothing left in the phone queue',await p.evaluate(()=>!localStorage.getItem('mpc-queue')));
 ok('no script errors',errs.length===0);
 await b.close();web.close();console.log(`\n${pass} passed, ${fail} failed`);process.exit(fail?1:0)})().catch(e=>{console.log('FAIL harness: '+e.message);process.exit(1)});
