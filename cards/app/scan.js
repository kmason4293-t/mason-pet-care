// Reads purchases out of a bank screenshot on this device. The picture is never uploaded or saved.
'use strict';
const Scan=(()=>{
const pad=n=>String(n).padStart(2,'0'),MON='jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
// Finds a date in a line of text. Dates with no year are taken as the most recent one.
function findDate(t,today){const [Y]=today.split('-').map(Number);let m=/\b(\d{1,2})[\/\-.](\d{1,2})(?:[\/\-.](\d{4}|\d{2}))?\b(?!\.\d)/.exec(t),y,mo,d;
 if(m)[mo,d,y]=[+m[1],+m[2],m[3]&&+m[3]];else if(m=/\b(jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b(?:,?\s*(\d{4}))?/i.exec(t))[mo,d,y]=[MON.indexOf(m[1].slice(0,3).toLowerCase())+1,+m[2],m[3]&&+m[3]];
 else if(m=/\b(today|yesterday)\b/i.exec(t))return{s:new Date(Date.parse(today+'T00:00:00Z')-(/y/i.test(m[0][0])?864e5:0)).toISOString().slice(0,10),text:m[0]};
 else return null;
 if(mo<1||mo>12||d<1||d>31)return null;if(y&&y<100)y+=2000;if(!y){y=Y;if(`${y}-${pad(mo)}-${pad(d)}`>today)y--}
 const s=`${y}-${pad(mo)}-${pad(d)}`;if(new Date(s+'T00:00:00Z').toISOString().slice(0,10)!==s||s>today||y<Y-3)return null;return{s,text:m[0]}}
const SKIP=/\b(total|balance|available|credit limit|minimum|statement|search|checking|savings|payment due|last updated)\b/i;
// "Transfer from savings" is a real line; a bare "Savings" is a page heading.
const skip=t=>SKIP.test(t)&&!/\b(transfer|xfer|deposit|zelle|from)\b/i.test(t);
const FULL=/^([-–—−+(]*)\$?([-–—−]?)(\d{1,3}(?:,\d{3})+|\d+)[.,](\d{2})\)?$/;
function cleanName(t){t=t.replace(/\d{6,}/g,'').replace(/[|_~©®°«»<>]/g,' ').replace(/^[^A-Za-z0-9]+/,'').replace(/(\.{2,}|…)\s*$/,'').replace(/\s+/g,' ').trim();if(/^(debit|credit|pos|card|check)?\s*(card\s*)?purch/i.test(t))return'Card purchase';
 if(t===t.toUpperCase())t=t.toLowerCase().replace(/(^|[\s&\-\/])([a-z])/g,(m,a,b)=>a+b.toUpperCase()).replace(/\.Com\b/i,'.com');return t.slice(0,80)}
const GUESS=[['subs',/netflix|hulu|spotify|disney|youtube|prime video|apple\.com|icloud|hbo|paramount|peacock|audible|patreon|crunchyroll|google one|google storage|dropbox|adobe|microsoft 365|office 365|walmart ?\+|amazon prime|prime member|game pass|playstation plus|ps plus|nintendo online|siriusxm|sirius|pandora|tidal|starz|showtime|fubo|sling tv|philo|canva|duolingo|chatgpt|openai|anthropic|claude\.ai|planet fitness|ring (basic|protect|plan)|dashpass|instacart\+/i],['food',/restaur|\brest\b|chinese|pizza|grill|cafe|coffee|starbucks|mcdonald|burger|taco|wendy|chick-?fil|subway|dunkin|doordash|grubhub|uber ?eats|diner|kitchen|bbq|sushi|wok|bakery|chipotle|panera/i],['fun',/cinema|theat|movie|amc\b|regal|ticket|steam|\bvalve\b|playstation|xbox|nintendo|bowl/i],['gas',/shell|exxon|chevron|\bbp\b|sunoco|wawa|sheetz|\bgas\b|fuel|speedway|marathon|circle k|7-?eleven|royal farms|citgo/i],['grocery',/grocer|kroger|walmart|wal-mart|aldi|lidl|food lion|giant|safeway|publix|costco|sam'?s club|trader joe|whole foods|weis|wegmans|harris teeter|market/i],['pets',/petco|petsmart|chewy|\bvet|animal/i],['health',/pharm|cvs|walgreens|rite aid|medical|dental|clinic|hospital/i],['shop',/amazon|amzn|target|best buy|ebay|etsy|home depot|lowe'?s|dollar|marshalls|tj ?maxx|kohl/i]];
// The bank's own label under the store name ("Dining", "Gas/Automotive") helps when the name alone doesn't.
const HINT=[['food',/dining|restaurant/i],['gas',/\bgas\b/i],['grocery',/grocer/i],['fun',/entertain/i],['health',/health|medical/i],['shop',/merchandise|shopping/i]];
const guess=n=>(GUESS.find(g=>g[1].test(n))||['other'])[0];
// words: [{t,x0,y0,x1,y1}] in picture pixels. Returns rows top to bottom; amount is null when it was hidden or unreadable.
function parse(words,W,today,second){words=words.filter(w=>w.t.trim());if(!words.length)return[];
 const hs=words.map(w=>w.y1-w.y0).sort((a,b)=>a-b),H=hs[hs.length>>1],lines=[];
 for(const w of [...words].sort((a,b)=>(a.y0+a.y1)-(b.y0+b.y1))){const c=(w.y0+w.y1)/2,l=lines.find(l=>Math.abs(l.c-c)<H*.55);if(l){l.w.push(w);l.c=l.w.reduce((n,x)=>n+(x.y0+x.y1)/2,0)/l.w.length}else lines.push({c,w:[w]})}
 for(const l of lines){l.w.sort((a,b)=>a.x0-b.x0);l.t=l.w.map(w=>w.t).join(' ')}
 // amounts sit on the right; "$" with no cents means something covered part of it
 const am=[];for(const l of lines){if(skip(l.t))continue;for(let i=l.w.length-1;i>=0;i--){const w=l.w[i];if(w.x1<W*.55)break;let t=w.t.replace(/^[^\d$+(\-–—−]+/,'').replace(/[^\d)]+$/,''),sign=i&&/^[-–—−+]$/.test(l.w[i-1].t)?l.w[i-1].t:'';const m=FULL.exec(t);
   if(m&&(/\$/.test(t)||m[4]))am.push({c:(w.y0+w.y1)/2,x0:sign?l.w[i-1].x0:w.x0,v:+(m[3].replace(/,/g,'')+'.'+m[4]),neg:/[-–—−(]/.test(sign+m[1]+m[2]),plus:/\+/.test(sign+m[1])});else if(/\$\s?\d/.test(w.t))am.push({c:(w.y0+w.y1)/2,x0:w.x0,v:null,raw:/\$\d{3,}$/.test(t)?+t.replace(/\D/g,'')/100:0,neg:/[-–—−]/.test(w.t)});else continue;break}}
 // Second reading of the amounts alone. A lost decimal point is recovered only if both readings have the same digits.
 if(second)for(const a of am){const b=second.find(b=>Math.abs(b.c-a.c)<H);if(a.v!=null)a.unsure=!b||b.v!==a.v;else if(a.raw){a.v=a.raw;a.unsure=!b||b.v!==a.raw}}
 const dl=lines.map(l=>({l,d:skip(l.t)?null:findDate(l.t,today)})).filter(x=>x.d);am.sort((a,b)=>a.c-b.c);
 // A date line whose amount was not seen at all still gets a row, so nothing goes missing quietly.
 if(am.length>1&&dl.length>=am.length*.7){const gaps=am.slice(1).map((a,i)=>a.c-am[i].c).sort((a,b)=>a-b),g=gaps[gaps.length>>1],off=[];for(const a of am){const n=dl.reduce((b,x)=>!b||Math.abs(x.l.c-a.c)<Math.abs(b.l.c-a.c)?x:b,null);off.push(n.l.c-a.c)}off.sort((a,b)=>a-b);const o=off[off.length>>1];if(Math.abs(o)<g*.5)for(const x of dl)if(!am.some(a=>Math.abs(a.c-(x.l.c-o))<g*.5))am.push({c:x.l.c-o,x0:W*.72,v:null,neg:null});am.sort((a,b)=>a.c-b.c)}
 const out=[];for(let i=0;i<am.length;i++){const a=am[i],gp=i?a.c-am[i-1].c:(am[1]?am[1].c-a.c:H*6),gn=am[i+1]?am[i+1].c-a.c:gp,top=a.c-Math.min(gp/2,H*4),bot=a.c+Math.min(gn/2,H*4);let date=null,name='',best=1e9,all='';
  for(const l of lines){if(l.c<top||l.c>bot||skip(l.t))continue;const left=l.w.filter(w=>w.x1<=a.x0+2),d=findDate(l.t,today);let t=left.map(w=>w.t).join(' ');if(d){date=date||d.s;t=t.replace(d.text,'')}t=t.replace(/\b(pending|posted|processing|today|yesterday)\b/ig,'');if((t.match(/[A-Za-z]/g)||[]).length<3)continue;all+=' '+t;const k=(d||/pending|posted/i.test(l.t)?1e4:0)+l.c;if(k<best){best=k;name=t}}
  if(!date)for(const x of dl)if(x.l.c<a.c)date=x.d.s; // date heading above a group of rows
  if(!date&&!name)continue;name=cleanName(name);out.push({name,day:date,amount:a.v,neg:a.neg,plus:!!a.plus,hint:all,interest:/\binterest charge/i.test(all),unsure:!!a.unsure,own:dl.some(x=>x.l.c>=top&&x.l.c<=bot)})}
 // Where nearly every row carries its own date, one without is a cut-off header or a menu, not a purchase.
 if(out.filter(r=>r.own).length>=out.length*.7)for(let i=out.length-1;i>=0;i--)if(!out[i].own)out.splice(i,1);
 // The sign most rows share means money out; the odd ones are deposits, payments or refunds.
 // A printed "+" is always money in, and so is a deposit-type name with no sign, even when every row is one.
 const IN=/payroll|direct dep|\bdeposit|zelle (payment )?from|cash ?out|instant pay|\bach credit|tax ref|refund/i,k=out.filter(r=>r.neg!=null&&!r.plus),n=k.filter(r=>r.neg).length,outNeg=n*2>=k.length&&n>0;for(const r of out){r.moneyIn=r.plus||(r.neg!=null&&r.neg!==outNeg)||(r.neg===false&&IN.test(r.hint));delete r.plus;r.cat=guess(r.name);if(r.cat==='other')r.cat=(HINT.find(g=>g[1].test(r.hint))||['other'])[0];delete r.hint;delete r.neg;delete r.own}return out}
// Costco receipt: [E] item number, short name, price, tax letter. A line ending in "-" is money off the item it names.
function parseReceipt(words,W,today,second){words=words.filter(w=>w.t.trim());const none={items:[],day:null,ok:null};if(!words.length)return none;const hs=words.map(w=>w.y1-w.y0).sort((a,b)=>a-b),H=hs[hs.length>>1],lines=[];
 for(const w of [...words].sort((a,b)=>(a.y0+a.y1)-(b.y0+b.y1))){const c=(w.y0+w.y1)/2,l=lines.find(l=>Math.abs(l.c-c)<H*.6);if(l){l.w.push(w);l.c=l.w.reduce((n,x)=>n+(x.y0+x.y1)/2,0)/l.w.length}else lines.push({c,w:[w]})}
 lines.sort((a,b)=>a.c-b.c);for(const l of lines){l.w.sort((a,b)=>a.x0-b.x0);l.t=l.w.map(w=>w.t).join(' ')}
 const day=lines.map(l=>findDate(l.t,today)).find(Boolean),items=[];let sub=null,unit=null;const two=l=>{const b=second&&second.find(b=>Math.abs(b.c-l.c)<H);return b?b.v:null};
 for(const l of lines){const m=/^(.*?)\s*\$?(\d{1,3}(?:,\d{3})*|\d{1,4})[.,]\s?(\d{2})\s?([-–—−]?)\s*[A-Z]?\s?[-–—−]?\s*$/i.exec(l.t.trim()),at=/(\d{1,2})\s*@\s*\$?(\d{1,4})[.,](\d{2})/.exec(l.t);
  if(at){unit={n:+at[1],p:+(at[2]+'.'+at[3])};continue}if(!m)continue;const v=+(m[2].replace(/,/g,'')+'.'+m[3]),off=/\d[.,]\s?\d{2}\s?[-–—−]|[-–—−]\s*$/.test(l.t.trim());let t=m[1].trim();
  if(/sub\s?-?total/i.test(t)){sub=v;break}if(/^\W*(tax|total|visa|amount|change|cash|instant savings)/i.test(t))break;
  if(off){const ref=/\/\s*(\d{2,8})/.exec(t),it=ref&&items.find(i=>i.no===ref[1])||items[items.length-1];if(it)it.off=(it.off||0)+v;continue}
  const n=/^\W*(?:[E€£F]\s+)?(\d{2,8})\s+(.*)$/i.exec(t),raw=n?n[2]:t;if((raw.match(/[A-Za-z]/g)||[]).length<2)continue;if(!n&&!items.length)continue;
  const b=two(l),each=unit&&Math.abs(unit.n*unit.p-v)<.02?unit:null,no=n?n[1]:null,old=no&&items.find(i=>i.no===no);unit=null;if(old&&old.price===(each?each.p:v)){old.qty+=each?each.n:1;continue}
  items.push({no,name:cleanName(raw.replace(/[*]+/g,' ')),price:each?each.p:v,qty:each?each.n:1,off:0,unsure:second?b!==v:false})}
 // The items minus the savings should add up to the printed subtotal.
 const sum=Math.round(items.reduce((a,i)=>a+i.price*i.qty-i.off,0)*100)/100;return{items,day:day?day.s:null,ok:sub==null?null:Math.abs(sum-sub)<.015,sum,sub}}
let W=null;const worker=onp=>W||(W=(async()=>{if(!window.Tesseract)await new Promise((ok,no)=>{const s=document.createElement('script');s.src='ocr/tesseract.min.js';s.onload=ok;s.onerror=()=>no(Error());document.head.append(s)});const u=f=>new URL('ocr/'+f,location.href).href;
 const w=await Tesseract.createWorker('eng',1,{workerPath:u('worker.min.js'),corePath:u('tesseract-core-simd-lstm.wasm.js'),langPath:u('').replace(/\/$/,''),workerBlobURL:false,cacheMethod:'none'});await w.setParameters({tessedit_pageseg_mode:'11',user_defined_dpi:'220'});return w})().catch(e=>{W=null;throw Error("Couldn't load the text reader. Check your internet and try again.")}));
// Gray, dark mode flipped to black on white, and a steady size: all easier to read.
async function prep(file){const url=URL.createObjectURL(file);try{const i=new Image();i.src=url;await i.decode();const k=Math.min(1.6,1400/i.naturalWidth,5200/i.naturalHeight),c=document.createElement('canvas');c.width=Math.round(i.naturalWidth*k);c.height=Math.round(i.naturalHeight*k);const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(i,0,0,c.width,c.height);const im=x.getImageData(0,0,c.width,c.height),d=im.data,h=new Uint32Array(256);
  for(let p=0;p<d.length;p+=4){const g=(d[p]*77+d[p+1]*150+d[p+2]*29)>>8;d[p]=g;h[g]++}let n=0,med=0;for(const half=d.length/8;med<255&&(n+=h[med])<half;med++);const flip=med<128,lo=flip?255-Math.min(255,med+200):60,hi=flip?255-med:med;for(let p=0;p<d.length;p+=4){let g=flip?255-d[p]:d[p];g=Math.max(0,Math.min(255,(g-lo)*255/Math.max(1,hi-lo)));d[p]=d[p+1]=d[p+2]=g;d[p+3]=255}x.putImageData(im,0,0);return c}finally{URL.revokeObjectURL(url)}}
async function read(file,today,receipt){let c;try{c=await prep(file)}catch{throw Error("That picture couldn't be opened.")}const w=await worker(),{data}=await w.recognize(c,{},{blocks:true,text:false});const words=[];for(const b of data.blocks||[])for(const p of b.paragraphs)for(const l of p.lines)for(const q of l.words)words.push({t:q.text,x0:q.bbox.x0,y0:q.bbox.y0,x1:q.bbox.x1,y1:q.bbox.y1});const x0=Math.round(c.width*.55),z=document.createElement('canvas');z.width=(c.width-x0)*1.5;z.height=c.height*1.5;z.getContext('2d').drawImage(c,x0,0,c.width-x0,c.height,0,0,z.width,z.height);let two=[];try{await w.setParameters({tessedit_char_whitelist:'0123456789$.,-+()'});const q=await w.recognize(z,{},{blocks:true,text:false});for(const b of q.data.blocks||[])for(const p of b.paragraphs)for(const l of p.lines)for(const v of l.words){const m=FULL.exec(v.text.replace(/^[^\d$+(-]+/,'').replace(/[^\d)]+$/,''));if(m)two.push({c:(v.bbox.y0+v.bbox.y1)/3,v:+(m[3].replace(/,/g,'')+'.'+m[4])})}}finally{await w.setParameters({tessedit_char_whitelist:''})}z.width=0;const r=(receipt?parseReceipt:parse)(words,c.width,today,two);c.width=c.height=0;return r}
return{read,parse,parseReceipt,findDate,guess,cleanName,stop:async()=>{const w=W;W=null;if(w)try{(await w).terminate()}catch{}}}})();
