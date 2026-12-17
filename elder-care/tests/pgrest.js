// A small PostgREST + GoTrue stand-in backed by the REAL schema on PGlite (real Postgres), so app tests exercise the real row-level security.
const {PGlite}=require('@electric-sql/pglite');const fs=require('fs'),path=require('path'),crypto=require('crypto');
const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const tok=(sub,anon)=>b64({alg:'none'})+'.'+b64({sub,is_anonymous:!!anon,exp:Math.floor(Date.now()/1000)+3600})+'.sig';
const ident=s=>{if(!/^[a-z_][a-z0-9_]*$/.test(s))throw Object.assign(new Error('bad name '+s),{status:400});return s};
async function createServer(){const db=new PGlite();
 await db.exec(`create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key default gen_random_uuid(), email text unique, pw text, is_anonymous boolean not null default false);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;grant usage on schema auth,public to anon,authenticated;
  alter default privileges in schema public grant all on tables to anon,authenticated;alter default privileges in schema public grant all on functions to anon,authenticated;alter default privileges in schema public grant all on sequences to anon,authenticated;`);
 await db.exec(fs.readFileSync(path.join(__dirname,'../supabase/schema.sql'),'utf8'));
 const calls=[];let q=Promise.resolve();const lock=f=>{const r=q.then(f,f);q=r.catch(()=>{});return r};
 const S={calls,db,offline:false,failPath:null,confirmEmail:false,anonOff:false};
 const R=(status,body)=>({ok:status>=200&&status<300,status,text:async()=>body===undefined||body===null?'':JSON.stringify(body)});
 const run=(sub,sql,p)=>lock(async()=>{try{await db.exec(`set role ${sub?'authenticated':'anon'};select set_config('request.jwt.claim.sub','${sub||''}',false)`);const r=await db.query(sql,p);return r}finally{await db.exec('reset role')}});
 const filt=(sp,skip,params,pre='')=>{const w=[];for(const[k,v]of sp){if(skip.includes(k))continue;const m=/^(eq|is|in|gte|lte|neq)\.(.*)$/.exec(v);if(!m)throw Object.assign(new Error('bad filter '+k),{status:400});const c=pre+ident(k);
  if(m[1]==='is')w.push(`${c} is ${m[2]==='null'?'null':'not null'}`);else if(m[1]==='in'){const vs=m[2].replace(/^\(|\)$/g,'').split(',');w.push(`${c}::text in (${vs.map(x=>(params.push(x),'$'+params.length)).join(',')})`)}else{params.push(m[2]);w.push(`${c}::text ${{eq:'=',neq:'<>',gte:'>=',lte:'<='}[m[1]]} $${params.length}`)}}return w.length?' where '+w.join(' and '):''};
 S.fetch=async(url,opts={})=>{const u=new URL(url),m=(opts.method||'GET').toUpperCase(),h=Object.fromEntries(Object.entries(opts.headers||{}).map(([k,v])=>[k.toLowerCase(),v]));let body=opts.body?JSON.parse(opts.body):undefined;
  if(S.offline)throw new TypeError('network down');calls.push({m,p:u.pathname,q:u.search,body});
  try{
  if(S.failPath&&u.pathname.includes(S.failPath))return R(500,{message:'database error'});
  if(u.pathname.startsWith('/auth/v1/')){const ep=u.pathname.slice(9),now=()=>({token_type:'bearer',expires_in:3600});
   if(ep==='signup'){if(!body||!body.email){if(S.anonOff)return R(422,{message:'Anonymous sign-ins are disabled'});const id=crypto.randomUUID();await db.query('insert into auth.users(id,is_anonymous) values($1,true)',[id]);return R(200,{...now(),access_token:tok(id,true),refresh_token:'r:'+id,user:{id}})}
    if(S.confirmEmail){await db.query('insert into auth.users(email,pw) values($1,$2)',[body.email,body.password]);return R(200,{id:'x'})}
    try{const r=await db.query('insert into auth.users(email,pw) values($1,$2) returning id',[body.email,body.password]);const id=r.rows[0].id;return R(200,{...now(),access_token:tok(id),refresh_token:'r:'+id,user:{id,email:body.email}})}catch{return R(422,{message:'User already registered'})}}
   if(ep==='token'){const g=u.searchParams.get('grant_type');if(g==='password'){const r=await db.query('select id from auth.users where email=$1 and pw=$2',[body.email,body.password]);if(!r.rows.length)return R(400,{error_description:'Invalid login credentials'});const id=r.rows[0].id;return R(200,{...now(),access_token:tok(id),refresh_token:'r:'+id,user:{id,email:body.email}})}
    if(g==='refresh_token'){const id=String(body.refresh_token).slice(2),r=await db.query('select is_anonymous a from auth.users where id=$1',[id]);if(!r.rows.length)return R(400,{message:'Invalid Refresh Token'});return R(200,{...now(),access_token:tok(id,r.rows[0].a),refresh_token:'r:'+id,user:{id}})}}
   return R(404,{message:'no such auth endpoint'})}
  const sub=h.authorization?JSON.parse(Buffer.from(h.authorization.split('.')[1],'base64url')).sub:null;if(!sub&&h.authorization===undefined&&false)return R(401,{});
  const ep=u.pathname.replace('/rest/v1/','');
  if(ep.startsWith('rpc/')){const fn=ident(ep.slice(4)),keys=Object.keys(body||{}),vals=keys.map(k=>body[k]);const r=await run(sub,`select ${fn}(${keys.map((k,i)=>ident(k)+' => $'+(i+1)).join(',')}) as r`,vals);const v=r.rows[0].r;return R(200,v===''||v===undefined?null:v instanceof Date?v.toISOString():v)}
  const t=ident(ep),sp=[...u.searchParams.entries()],prefer=h.prefer||'',params=[];
  if(m==='GET'){const sel=(u.searchParams.get('select')||'*').split(',').map(c=>c==='*'?'*':ident(c.trim())).join(','),ord=u.searchParams.get('order'),lim=u.searchParams.get('limit'),off=u.searchParams.get('offset');
   const w=filt(sp,['select','order','limit','offset'],params);const o=ord?' order by '+ord.split(',').map(x=>{const[c,d]=x.split('.');return ident(c)+(d==='desc'?' desc':'')}).join(','):'';
   const r=await run(sub,`select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) as r from (select ${sel} from public.${t}${w}${o}${lim?' limit '+(+lim):''}${off?' offset '+(+off):''}) x`,params);return R(200,r.rows[0].r)}
  if(m==='POST'){const rows=Array.isArray(body)?body:[body],cols=[...new Set(rows.flatMap(Object.keys))].map(ident),oc=u.searchParams.get('on_conflict'),rep=/representation/.test(prefer);
   const sql=`insert into public.${t}(${cols.join(',')}) select ${cols.join(',')} from jsonb_populate_recordset(null::public.${t},$1::jsonb)${oc?` on conflict (${oc.split(',').map(ident).join(',')}) do nothing`:''}${rep?' returning to_jsonb('+t+') as r':''}`;
   const r=await run(sub,sql,[JSON.stringify(rows)]);return rep?R(201,r.rows.map(x=>x.r)):R(201)}
  if(m==='PATCH'){const cols=Object.keys(body).map(ident),w=filt(sp,[],params,t+'.');params.push(JSON.stringify(body));const rep=/representation/.test(prefer);
   const r=await run(sub,`update public.${t} set ${cols.map(c=>c+'=r.'+c).join(',')} from (select * from jsonb_populate_record(null::public.${t},$${params.length}::jsonb)) r${w}${rep?' returning to_jsonb('+t+') as r':''}`,params);return rep?R(200,r.rows.map(x=>x.r)):R(204)}
  if(m==='DELETE'){const w=filt(sp,[],params);await run(sub,`delete from public.${t}${w}`,params);return R(204)}
  return R(405,{message:'method'})}
  catch(e){const c=e.code;return R(e.status||(c==='42501'?403:c==='23505'?409:400),{message:e.message,code:c})}};
 S.addUser=async(email,pw)=>{const r=await db.query('insert into auth.users(email,pw) values($1,$2) returning id',[email,pw]);return r.rows[0].id};
 return S}
module.exports={createServer,tok};
