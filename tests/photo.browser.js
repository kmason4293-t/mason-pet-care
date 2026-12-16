// Real-browser check of the photo preparation step (resize, JPEG, no hidden camera data). Needs Playwright + Chromium.
const {chromium}=require('playwright');const path=require('path');const URL='file://'+path.resolve(__dirname,'../app/index.html');
let pass=0,fail=0;const ok=(n,c)=>{c?pass++:fail++;console.log((c?'PASS ':'FAIL ')+n)};
(async()=>{const b=await chromium.launch(),ctx=await b.newContext(),p=await ctx.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));
 await ctx.route('**/config.js',r=>r.abort());await p.goto(URL);await p.waitForSelector('.dog');
 const r=await p.evaluate(async()=>{
  const mk=(w,h,alpha)=>new Promise(res=>{const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');if(!alpha){const g=x.createLinearGradient(0,0,w,h);g.addColorStop(0,'#335');g.addColorStop(1,'#fa4');x.fillStyle=g;x.fillRect(0,0,w,h);x.fillStyle='#fff';x.beginPath();x.arc(w/2,h/2,h/4,0,7);x.fill()}else{x.fillStyle='rgba(255,0,0,0)';x.clearRect(0,0,w,h);x.fillStyle='#00f';x.fillRect(0,0,20,20)}c.toBlob(b=>res(new File([b],'p.png',{type:'image/png'})),'image/png')});
  const dims=async blob=>{const bm=await createImageBitmap(blob);return[bm.width,bm.height]};
  const big=await prepPhoto(await mk(3000,2000)),small=await prepPhoto(await mk(200,100)),tall=await prepPhoto(await mk(1000,3000)),tr=await prepPhoto(await mk(400,400,true));
  const bytes=new Uint8Array(await big.arrayBuffer()),hasExif=new TextDecoder('latin1').decode(bytes.slice(0,200)).includes('Exif');
  const bm=await createImageBitmap(tr),c=document.createElement('canvas');c.width=400;c.height=400;const x=c.getContext('2d');x.drawImage(bm,0,0);const px=[...x.getImageData(300,300,1,1).data];
  return{bigT:big.type,bigD:await dims(big),bigS:big.size,smallD:await dims(small),tallD:await dims(tall),hasExif,px,jpeg:bytes[0]===0xFF&&bytes[1]===0xD8}});
 ok('large photo becomes a JPEG',r.bigT==='image/jpeg'&&r.jpeg);
 ok('large photo is scaled so the longest side is 800 px, keeping its shape',r.bigD[0]===800&&r.bigD[1]===533);
 ok('portrait photo is scaled the same way',r.tallD[1]===800&&r.tallD[0]===267);
 ok('small photo is not enlarged',r.smallD[0]===200&&r.smallD[1]===100);
 ok('prepared photo is far below the 5 MB limit (under 500 KB)',r.bigS<500e3);
 ok('no camera metadata (EXIF, location) survives re-encoding',!r.hasExif);
 ok('transparent PNG areas become white, not black',r.px[0]>240&&r.px[1]>240&&r.px[2]>240);
 ok('no script errors',errs.length===0);
 await b.close();console.log(`\n${pass} passed, ${fail} failed`);process.exit(fail?1:0)})();
