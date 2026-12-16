// A small in-memory imitation of the Supabase endpoints the app uses (auth + REST), including the
// access rules that matter (membership, caregiver identity, duplicate-safe inserts, server timestamps).
// It is NOT the real service: see supabase/ for the real rules and docs/QA.md for what was verified live.
const crypto=require('crypto');const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt=(uid,email)=>b64({alg:'HS256',typ:'JWT'})+'.'+b64({sub:uid,email,role:'authenticated'})+'.sig';
function createServer(){
 const st={users:[],tokens:{},refresh:{},households:[],members:[],dogs:[],events:[],corr:[],calls:[],offline:false,dropAfterSave:0,expire401:0,refreshFails:false,confirmEmail:false,recoverCalls:[],passwordSets:[]};
 const R=(status,body)=>({ok:status>=200&&status<300,status,text:async()=>body==null?'':JSON.stringify(body)});
 const sess=u=>{const access=jwt(u.id,u.email),refresh='rt-'+crypto.randomUUID();st.tokens[access]=u.id;st.refresh[refresh]=u.id;return{access_token:access,refresh_token:refresh,expires_in:3600,user:{id:u.id,email:u.email}}};
 st.addUser=(email,password,confirmed=true)=>{const u={id:crypto.randomUUID(),email,password,confirmed};st.users.push(u);return u};
 const ACT=['Feed','Water','Bathroom','Walk','Medication','Comfort','Behavior','Mobility','Grooming','Memory','Other'];
 st.fetch=async(url,opts={})=>{
  if(st.offline)throw new TypeError('Failed to fetch');
  const u=new URL(url),m=opts.method||'GET',h=opts.headers||{},body=opts.body?JSON.parse(opts.body):undefined,p=u.pathname,q=u.searchParams;
  st.calls.push({m,p,search:u.search,body,auth:h.Authorization,prefer:h.Prefer});
  if(!h.apikey)return R(401,{message:'No API key found in request'});
  const uid=st.tokens[(h.Authorization||'').replace('Bearer ','')]||null;
  const eq=k=>{const v=q.get(k);return v&&v.startsWith('eq.')?v.slice(3):null};
  const mem=hid=>!!uid&&st.members.some(x=>x.household_id===hid&&x.user_id===uid);
  const owner=hid=>!!uid&&st.members.some(x=>x.household_id===hid&&x.user_id===uid&&x.role==='owner');
  if(p.startsWith('/rest/v1/')&&st.expire401>0){st.expire401--;return R(401,{message:'JWT expired'})}
  // ---- auth
  if(p==='/auth/v1/signup'){if(!body.password||body.password.length<6)return R(422,{msg:'Password should be at least 6 characters.'});let x=st.users.find(v=>v.email===body.email);if(!x)x=st.addUser(body.email,body.password,!st.confirmEmail);return st.confirmEmail?R(200,{id:x.id,email:x.email}):R(200,sess(x))}
  if(p==='/auth/v1/token'){const g=q.get('grant_type');if(g==='password'){const x=st.users.find(v=>v.email===body.email&&v.password===body.password);if(!x)return R(400,{error:'invalid_grant',error_description:'Invalid login credentials'});if(!x.confirmed)return R(400,{error_description:'Email not confirmed'});return R(200,sess(x))}
   if(g==='refresh_token'){if(st.refreshFails||!st.refresh[body.refresh_token])return R(400,{error_description:'Invalid Refresh Token: Refresh Token Not Found'});return R(200,sess(st.users.find(v=>v.id===st.refresh[body.refresh_token])))}}
  if(p==='/auth/v1/logout')return R(204);
  if(p==='/auth/v1/recover'){st.recoverCalls.push({email:body.email,redirect:q.get('redirect_to')});return R(200,{})}
  if(p==='/auth/v1/user'&&m==='PUT'){if(!uid)return R(401,{message:'invalid JWT'});st.passwordSets.push({uid,auth:h.Authorization});return R(200,{id:uid})}
  if(!uid)return R(401,{message:'JWT required'});
  // ---- rest
  const finish=r=>{if(st.dropAfterSave>0&&p==='/rest/v1/care_events'&&m==='POST'){st.dropAfterSave--;throw new TypeError('Failed to fetch')}return r};
  if(p==='/rest/v1/household_members'&&m==='GET'){const hid=eq('household_id'),who=eq('user_id');return R(200,st.members.filter(x=>(hid?x.household_id===hid&&mem(hid):true)&&(who?x.user_id===who&&who===uid:true)&&(hid||who)))}
  if(p==='/rest/v1/dogs'){if(m==='GET'){const hid=eq('household_id');return R(200,mem(hid)?st.dogs.filter(d=>d.household_id===hid):[])}
   if(m==='POST'){for(const d of body){if(!mem(d.household_id))return R(403,{code:'42501',message:'new row violates row-level security policy for table "dogs"'});st.dogs.push({id:crypto.randomUUID(),archived:false,care_notes:null,created_at:new Date(Date.now()+st.dogs.length).toISOString(),...d})}return R(201)}
   if(m==='PATCH'){const d=st.dogs.find(x=>x.id===eq('id'));if(!d||!mem(d.household_id))return R(204);if(body.care_notes&&body.care_notes.length>500)return R(400,{message:'violates check constraint'});Object.assign(d,body);return R(204)}}
  if(p==='/rest/v1/care_events'){
   if(m==='GET'){const hid=eq('household_id');let r=mem(hid)?st.events.filter(e=>e.household_id===hid):[];r=[...r].sort((a,b)=>Date.parse(b.occurred_at)-Date.parse(a.occurred_at));const off=+q.get('offset')||0,lim=Math.min(+q.get('limit')||1000,1000);return R(200,r.slice(off,off+lim))}
   if(m==='POST'){const ign=/ignore-duplicates/.test(h.Prefer||'');const add=[];for(const e of body){
     if(!mem(e.household_id)||e.caregiver_id!==uid)return R(403,{code:'42501',message:'new row violates row-level security policy for table "care_events"'});
     if(!st.dogs.some(d=>d.id===e.dog_id&&d.household_id===e.household_id))return R(409,{code:'23503',message:'violates foreign key constraint'});
     if(!ACT.includes(e.activity))return R(400,{code:'23514',message:'violates check constraint'});
     if(Date.parse(e.occurred_at)>Date.now()+300000)return R(400,{code:'P0001',message:'event time is in the future'});
     if(st.events.some(x=>x.id===e.id||(x.household_id===e.household_id&&x.client_event_id===e.client_event_id&&x.dog_id===e.dog_id))){if(ign)continue;return R(409,{code:'23505',message:'duplicate key value violates unique constraint'})}
     add.push({...e,created_at:new Date().toISOString()})}
    st.events.push(...add);return finish(R(201))}}
  if(p==='/rest/v1/event_corrections'){
   if(m==='GET'){const r=st.corr.filter(c=>{const e=st.events.find(x=>x.id===c.event_id);return e&&mem(e.household_id)&&(!q.get('new_values->>void')||String(c.new_values.void)==='true')});return R(200,r.map(c=>({event_id:c.event_id,created_at:c.created_at})))}
   if(m==='POST'){const e=st.events.find(x=>x.id===body.event_id);if(!e||!mem(e.household_id)||body.corrected_by!==uid)return R(403,{code:'42501',message:'new row violates row-level security policy'});st.corr.push({...body,created_at:new Date().toISOString()});return R(201)}}
  if(p==='/rest/v1/rpc/create_household'){const id=crypto.randomUUID();st.households.push({id,name:body.hname});st.members.push({household_id:id,user_id:uid,display_name:body.my_name,role:'owner'});return R(200,id)}
  if(p==='/rest/v1/rpc/add_member_by_email'){if(!owner(body.h))return R(400,{code:'P0001',message:'owners only'});const x=st.users.find(v=>v.email.toLowerCase()===String(body.member_email).trim().toLowerCase());if(!x)return R(400,{code:'P0001',message:'no account with that email yet'});if(st.members.some(v=>v.household_id===body.h&&v.user_id===x.id))return R(409,{code:'23505',message:'duplicate key value violates unique constraint'});st.members.push({household_id:body.h,user_id:x.id,display_name:body.dname,role:'caregiver'});return R(200,null)}
  return R(404,{message:'not found'})};
 return st}
module.exports={createServer,jwt};
