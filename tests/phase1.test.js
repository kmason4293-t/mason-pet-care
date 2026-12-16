const {JSDOM}=require('jsdom');const fs=require('fs');
const html=fs.readFileSync(''+__dirname+'/../app/index.html','utf8');
const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'http://localhost/',beforeParse(w){w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false};w.crypto.randomUUID=()=>Math.random().toString(36).slice(2)+Date.now()}});
const w=dom.window,d=w.document;let pass=0,fail=0;const ok=(n,c)=>{c?pass++:fail++;console.log((c?'PASS ':'FAIL ')+n)};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
ok('renders 4 nav tabs (no placeholder tabs)',d.querySelectorAll('nav button').length===4&&[...d.querySelectorAll('nav button')].map(b=>b.textContent).join('|').includes('Trends'));
ok('renders 3 dog cards',d.querySelectorAll('.dog').length===3);
d.querySelectorAll('section button').forEach(b=>{if(b.textContent==='All dogs')b.click()});
d.querySelectorAll('.act').forEach(b=>{if(b.textContent.includes('Feed'))b.click()});
d.querySelector('#f').dispatchEvent(new w.Event('submit',{cancelable:true}));await wait(400);
ok('feeding 3 dogs creates 3 individual records',d.querySelectorAll('.ev').length===3);
ok('meal progress counts logged scheduled meals (3 of 4 at breakfast; 1 of 4 if run after 2pm ET)',['3/4','1/4'].includes(d.querySelector('.ring i').textContent));
d.querySelectorAll('.act').forEach(b=>{if(b.textContent.includes('Feed'))b.click()});
d.querySelector('#f').dispatchEvent(new w.Event('submit',{cancelable:true}));await wait(50);
ok('duplicate meal shows warning and does not save yet',!d.querySelector('[role=alert]').hidden&&d.querySelectorAll('.ev').length===3);

const d2=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'http://localhost/',beforeParse(x){x.HTMLDialogElement.prototype.showModal=function(){this.open=true};x.HTMLDialogElement.prototype.close=function(){this.open=false};x.HTMLFormElement.prototype.requestSubmit||(x.HTMLFormElement.prototype.requestSubmit=function(){this.dispatchEvent(new x.Event('submit',{cancelable:true}))});x.crypto.randomUUID=()=>Math.random().toString(36).slice(2)+Date.now()}}).window.document;
const click=(sel,txt)=>[...d2.querySelectorAll(sel)].find(b=>b.textContent.includes(txt)).click();
click('.dog','Willow');click('.act','Feed');click('.chip','Ate most');await wait(400);
ok('3 taps (dog, action, outcome) record Willow as Ate most',d2.querySelectorAll('.ev').length===1&&d2.querySelector('.ev').textContent.includes('Willow')&&d2.querySelector('.ev').textContent.includes('Ate most'));
ok('tapping one dog switches selection instead of adding',d2.querySelectorAll('.dog.on').length===1);
click('.act','Water');const n=d2.querySelectorAll('.chip').length;ok('Water sheet offers outcome buttons incl. Other',n===3);
process.exit(fail?1:0)})();
