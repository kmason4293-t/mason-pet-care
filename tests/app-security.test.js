const {JSDOM}=require('jsdom');const fs=require('fs');const html=fs.readFileSync(__dirname+'/../app/index.html','utf8');
let pass=0,fail=0;const ok=(n,c)=>{c?pass++:fail++;console.log((c?'PASS ':'FAIL ')+n)};
const boot=ls=>new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'http://localhost/',beforeParse(w){if(ls!==undefined)w.localStorage.setItem('mpc-demo',ls);w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false};w.HTMLFormElement.prototype.requestSubmit=function(){this.dispatchEvent(new w.Event('submit',{cancelable:true}))};w.crypto.randomUUID=()=>Math.random().toString(36).slice(2)}}).window.document;
let d=boot(JSON.stringify({who:'<b>x</b>',dogs:[{id:'a b<',name:'<img src=x onerror=alert(1)>',age:'9',weight:'99999'}],log:[{dog:'a',act:'<script>',outcome:'<svg onload=1>',who:'<i>',at:1}]}));
ok('stored text is rendered as text, never as HTML',!d.querySelector('#v img,#v svg,#v script')&&d.body.textContent.includes('<img src=x')&&d.body.textContent.includes('<b>x</b>'));
ok('out-of-range stored weight is clamped to 300',d.body.textContent.includes('300 lb'));
ok('no inline event-handler attributes in the DOM',![...d.querySelectorAll('*')].some(e=>[...e.attributes].some(a=>/^on/i.test(a.name))));
for(const bad of ['"abc"','[1,2]','{"dogs":"x","log":5}','not json','null']){d=boot(bad);ok('corrupt storage ('+bad.slice(0,12)+') does not break the app',d.querySelectorAll('nav button').length===3&&d.querySelectorAll('.dog').length>=1)}
d=boot();[...d.querySelectorAll('.act')].find(b=>b.textContent.includes('Feed')).click();[...d.querySelectorAll('.chip')].find(b=>b.textContent==='Other').click();
ok('Other text is length-limited to 200',d.querySelector('#oth').getAttribute('maxlength')==='200');ok('notes are length-limited to 2000',d.querySelector('#nt').getAttribute('maxlength')==='2000');
const csp=d.querySelector('meta[http-equiv="Content-Security-Policy"]')?.content||'';
const conn=(csp.match(/connect-src ([^;]+)/)||[])[1]||'';
ok('CSP allows network access to exactly one named Supabase host (no wildcards)',/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(conn.trim()));
ok('CSP blocks forms, base-tag injection and unlisted sources',/form-action 'none'/.test(csp)&&/base-uri 'none'/.test(csp)&&/default-src 'none'/.test(csp)&&!/\*/.test(csp));
ok('CSP host matches the project in config.js',(()=>{const cfg=require('fs').readFileSync(__dirname+'/../app/config.js','utf8').match(/url:"(https:\/\/[^"]+)"/);return cfg&&conn.trim()===cfg[1]})());
ok('page loads no external scripts or stylesheets',!/<(script|link)[^>]+(src|href)=["']https?:/i.test(html));
console.log(`\n${pass} passed, ${fail} failed`);process.exit(fail?1:0);
