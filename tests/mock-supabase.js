// A small in-memory imitation of the Supabase endpoints the app uses (auth + REST), including the
// access rules that matter (membership, caregiver identity, duplicate-safe inserts, server timestamps).
// It is NOT the real service: see supabase/ for the real rules and docs/QA.md for what was verified live.
const crypto=require('crypto');const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt=(uid,email,anon)=>b64({alg:'HS256',typ:'JWT'})+'.'+b64({sub:uid,email,role:'authenticated',is_anonymous:!!anon})+'.sig';
function createServer(){
 const st={users:[],tokens:{},refresh:{},households:[],members:[],codes:[],files:{},dogs:[],events:[],corr:[],calls:[],offline:false,dropAfterSave:0,expire401:0,refreshFails:false,confirmEmail:false,recoverCalls:[],passwordSets:[]};
 const R=(status,body)=>({ok:status>=200&&status<300,status,text:async()=>body==null?'':JSON.stringify(body)});
 const sess=u=>{const access=jwt(u.id,u.email,u.anon),refresh='rt-'+crypto.randomUUID();st.tokens[access]=u.id;st.refresh[refresh]=u.id;return{access_token:access,refresh_token:refresh,expires_in:3600,user:{id:u.id,email:u.email,is_anonymous:!!u.anon}}};
 st.addUser=(email,password,confirmed=true)=>{const u={id:crypto.randomUUID(),email,password,confirmed};st.users.push(u);return u};
 const ACT=['Feed','Water','Bathroom','Walk','Medication','Comfort','Behavior','Mobility','Accident','Grooming','Memory','Other'];
 st.fetch=async(url,opts={})=>{
  if(st.offline)throw new TypeError('Failed to fetch');
  const u=new URL(url),m=opts.method||'GET',h=opts.headers||{},body=typeof opts.body==='string'?JSON.parse(opts.body):undefined,p=u.pathname,q=u.searchParams;
  st.calls.push({m,p,search:u.search,body,auth:h.Authorization,prefer:h.Prefer,type:h['Content-Type'],size:opts.body&&opts.body.size});
  if(!h.apikey)return R(401,{message:'No API key found in request'});
  const uid=st.tokens[(h.Authorization||'').replace('Bearer ','')]||null;
  const eq=k=>{const v=q.get(k);return v&&v.startsWith('eq.')?v.slice(3):null};
  const mem=hid=>!!uid&&st.members.some(x=>x.household_id===hid&&x.user_id===uid&&x.role!=='guest');
  const guest=hid=>!!uid&&st.members.some(x=>x.household_id===hid&&x.user_id===uid&&x.role==='guest'&&Date.parse(x.expires_at)>Date.now());
  const see=hid=>mem(hid)||guest(hid),recent=e=>Date.now()-Date.parse(e.occurred_at)<48*3600e3;
  const owner=hid=>!!uid&&st.members.some(x=>x.household_id===hid&&x.user_id===uid&&x.role==='owner');
  if(p.startsWith('/rest/v1/')&&st.expire401>0){st.expire401--;return R(401,{message:'JWT expired'})}
  // ---- auth
  if(p==='/auth/v1/signup'&&!body.email&&!body.password){if(st.anonDisabled)return R(422,{code:'anonymous_provider_disabled',msg:'Anonymous sign-ins are disabled'});const x={id:crypto.randomUUID(),anon:true,confirmed:true};st.users.push(x);return R(200,sess(x))}
  if(p==='/auth/v1/signup'){if(!body.password||body.password.length<6)return R(422,{msg:'Password should be at least 6 characters.'});let x=st.users.find(v=>v.email===body.email);if(!x)x=st.addUser(body.email,body.password,!st.confirmEmail);return st.confirmEmail?R(200,{id:x.id,email:x.email}):R(200,sess(x))}
  if(p==='/auth/v1/token'){const g=q.get('grant_type');if(g==='password'){const x=st.users.find(v=>v.email===body.email&&v.password===body.password);if(!x)return R(400,{error:'invalid_grant',error_description:'Invalid login credentials'});if(!x.confirmed)return R(400,{error_description:'Email not confirmed'});return R(200,sess(x))}
   if(g==='refresh_token'){if(st.refreshFails||!st.refresh[body.refresh_token])return R(400,{error_description:'Invalid Refresh Token: Refresh Token Not Found'});return R(200,sess(st.users.find(v=>v.id===st.refresh[body.refresh_token])))}}
  if(p==='/auth/v1/logout')return R(204);
  if(p==='/auth/v1/recover'){st.recoverCalls.push({email:body.email,redirect:q.get('redirect_to')});return R(200,{})}
  if(p==='/auth/v1/user'&&m==='PUT'){if(!uid)return R(401,{message:'invalid JWT'});st.passwordSets.push({uid,auth:h.Authorization});return R(200,{id:uid})}
  if(!uid)return R(401,{message:'JWT required'});
  // ---- storage (private dog-photos bucket; same rule as supabase/storage.sql: only owners/caregivers of the folder's household)
  if(p.startsWith('/storage/v1/object/')){const key=decodeURIComponent(p.replace(/^\/storage\/v1\/object\/(authenticated\/)?dog-photos\//,'')),hid=key.split('/')[0];
   if(m==='GET'){const f=st.files[key];if(!f||!mem(hid))return R(404,{message:'Object not found'});return{ok:true,status:200,text:async()=>'',blob:async()=>f.blob}}
   if(m==='POST'){if(st.offlineStorage)throw new TypeError('Failed to fetch');if(!mem(hid))return R(403,{message:'new row violates row-level security policy'});if(!['image/jpeg','image/png','image/webp'].includes(h['Content-Type']))return R(415,{message:'mime type not supported'});if(opts.body.size>5242880)return R(413,{message:'The object exceeded the maximum allowed size'});if(st.files[key])return R(409,{message:'The resource already exists'});st.files[key]={blob:opts.body,type:h['Content-Type']};return R(200,{Key:'dog-photos/'+key})}
   if(m==='DELETE'){if(!mem(hid))return R(403,{message:'not allowed'});delete st.files[key];return R(200,{message:'Successfully deleted'})}}
  // ---- rest
  const finish=r=>{if(st.dropAfterSave>0&&p==='/rest/v1/care_events'&&m==='POST'){st.dropAfterSave--;throw new TypeError('Failed to fetch')}return r};
  if(p==='/rest/v1/household_members'&&m==='GET'){const hid=eq('household_id'),who=eq('user_id');return R(200,st.members.filter(x=>(hid?x.household_id===hid&&see(hid):true)&&(who?x.user_id===who&&who===uid&&see(x.household_id):true)&&(hid||who)))}
  if(p==='/rest/v1/dogs'){if(m==='GET'){const hid=eq('household_id');return R(200,see(hid)?st.dogs.filter(d=>d.household_id===hid):[])}
   if(m==='POST'){for(const d of body){if(!mem(d.household_id))return R(403,{code:'42501',message:'new row violates row-level security policy for table "dogs"'});st.dogs.push({id:crypto.randomUUID(),archived:false,care_notes:null,meals:['Breakfast','Dinner'],created_at:new Date(Date.now()+st.dogs.length).toISOString(),...d})}return R(201)}
   if(m==='PATCH'){const d=st.dogs.find(x=>x.id===eq('id'));if(!d||!mem(d.household_id))return R(204);if(st.failDogPatch)return R(500,{message:'database error'});if(body.care_notes&&body.care_notes.length>500)return R(400,{message:'violates check constraint'});Object.assign(d,body);return R(204)}}
  if(p==='/rest/v1/care_events'){
   if(m==='GET'){const hid=eq('household_id');let r=mem(hid)?st.events.filter(e=>e.household_id===hid):guest(hid)?st.events.filter(e=>e.household_id===hid&&recent(e)):[];r=[...r].sort((a,b)=>Date.parse(b.occurred_at)-Date.parse(a.occurred_at));const off=+q.get('offset')||0,lim=Math.min(+q.get('limit')||1000,1000);return R(200,r.slice(off,off+lim))}
   if(m==='POST'){const ign=/ignore-duplicates/.test(h.Prefer||'');const add=[];for(const e of body){
     if(!see(e.household_id)||e.caregiver_id!==uid)return R(403,{code:'42501',message:'new row violates row-level security policy for table "care_events"'});
     if(!st.dogs.some(d=>d.id===e.dog_id&&d.household_id===e.household_id))return R(409,{code:'23503',message:'violates foreign key constraint'});
     if(!ACT.includes(e.activity))return R(400,{code:'23514',message:'violates check constraint'});
     if(Date.parse(e.occurred_at)>Date.now()+300000)return R(400,{code:'P0001',message:'event time is in the future'});
     if(st.events.some(x=>x.id===e.id||(x.household_id===e.household_id&&x.client_event_id===e.client_event_id&&x.dog_id===e.dog_id))){if(ign)continue;return R(409,{code:'23505',message:'duplicate key value violates unique constraint'})}
     add.push({...e,created_at:new Date().toISOString()})}
    st.events.push(...add);return finish(R(201))}}
  if(p==='/rest/v1/event_corrections'){
   if(m==='GET'){const r=st.corr.filter(c=>{const e=st.events.find(x=>x.id===c.event_id);return e&&(mem(e.household_id)||(guest(e.household_id)&&recent(e)))&&(!q.get('new_values->>void')||String(c.new_values.void)==='true')});return R(200,r.map(c=>({event_id:c.event_id,created_at:c.created_at})))}
   if(m==='POST'){const e=st.events.find(x=>x.id===body.event_id);if(!e||!(mem(e.household_id)||(guest(e.household_id)&&e.caregiver_id===uid))||body.corrected_by!==uid)return R(403,{code:'42501',message:'new row violates row-level security policy'});st.corr.push({...body,created_at:new Date().toISOString()});return R(201)}}
  const hsh=c=>crypto.createHash('sha256').update(String(c).replace(/[^A-Za-z0-9]/g,'').toUpperCase()).digest('hex');
  if(p==='/rest/v1/rpc/my_quick_link'){st.ql=st.ql||{};if(body.do_what==='off')delete st.ql[uid];if(body.do_what==='on'&&!st.ql[uid])st.ql[uid]=crypto.randomBytes(32).toString('hex');return R(200,st.ql[uid]||null)}
  if(p==='/rest/v1/rpc/create_guest_code'){if(!owner(body.h))return R(400,{code:'P0001',message:'owners only'});if(!(body.days>=1&&body.days<=30))return R(400,{code:'P0001',message:'days must be 1 to 30'});const raw=crypto.randomBytes(6).toString('hex').toUpperCase(),exp=new Date(Date.now()+body.days*864e5).toISOString();st.codes.push({household_id:body.h,hash:hsh(raw),expires_at:exp,revoked:false});return R(200,{code:raw.slice(0,4)+'-'+raw.slice(4,8)+'-'+raw.slice(8),expires_at:exp})}
  if(p==='/rest/v1/rpc/redeem_guest_code'){const me=st.users.find(v=>v.id===uid);if(!me||!me.anon)return R(400,{code:'P0001',message:'guest codes are for guest sessions only'});const nm=String(body.guest_name||'').trim();if(!nm||nm.length>40)return R(400,{code:'P0001',message:'enter a name (1 to 40 characters)'});const c=st.codes.find(x=>x.hash===hsh(body.code)&&!x.revoked&&Date.parse(x.expires_at)>Date.now());if(!c)return R(400,{code:'P0001',message:'invalid or expired code'});st.members=st.members.filter(x=>!(x.user_id===uid&&x.household_id===c.household_id));st.members.push({household_id:c.household_id,user_id:uid,display_name:nm,role:'guest',expires_at:c.expires_at});return R(200,c.household_id)}
  if(p==='/rest/v1/rpc/guest_status'){if(!owner(body.h))return R(400,{code:'P0001',message:'owners only'});return R(200,{active_codes:st.codes.filter(x=>x.household_id===body.h&&!x.revoked&&Date.parse(x.expires_at)>Date.now()).length,guests:st.members.filter(x=>x.household_id===body.h&&x.role==='guest'&&Date.parse(x.expires_at)>Date.now()).map(x=>({name:x.display_name,expires_at:x.expires_at}))})}
  if(p==='/rest/v1/rpc/end_guest_access'){if(!owner(body.h))return R(400,{code:'P0001',message:'owners only'});st.codes.filter(x=>x.household_id===body.h).forEach(x=>x.revoked=true);st.members.filter(x=>x.household_id===body.h&&x.role==='guest').forEach(x=>x.expires_at=new Date().toISOString());return R(204)}
  if(p==='/rest/v1/rpc/create_household'){if(st.users.find(v=>v.id===uid&&v.anon))return R(400,{code:'P0001',message:'guests cannot create households'});const id=crypto.randomUUID();st.households.push({id,name:body.hname});st.members.push({household_id:id,user_id:uid,display_name:body.my_name,role:'owner'});return R(200,id)}
  if(p==='/rest/v1/rpc/add_member_by_email'){if(!owner(body.h))return R(400,{code:'P0001',message:'owners only'});const x=st.users.find(v=>v.email.toLowerCase()===String(body.member_email).trim().toLowerCase());if(!x)return R(400,{code:'P0001',message:'no account with that email yet'});if(st.members.some(v=>v.household_id===body.h&&v.user_id===x.id))return R(409,{code:'23505',message:'duplicate key value violates unique constraint'});st.members.push({household_id:body.h,user_id:x.id,display_name:body.dname,role:'caregiver'});return R(200,null)}
  return R(404,{message:'not found'})};
 return st}
module.exports={createServer,jwt};
