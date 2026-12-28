// Runs the real schema on Postgres (PGlite) and tries to break in. node cards/tests/rls.test.js
const {PGlite}=require('@electric-sql/pglite'),fs=require('fs'),path=require('path');const root=path.join(__dirname,'../..');
let pass=0,fail=0;const ok=(n,c)=>{c?pass++:fail++;console.log((c?'PASS ':'FAIL ')+n)};
const [A,B,C,D]=[1,2,3,4].map(n=>`${n}`.repeat(8)+'-1111-4111-8111-111111111111'),H1='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',K='cccccccc-cccc-4ccc-8ccc-cccccccccccc';
(async()=>{const db=new PGlite();await db.exec(`create role anon nologin;create role authenticated nologin;create role service_role nologin;create schema auth;create table auth.users(id uuid primary key,email text,is_anonymous boolean default false);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;grant usage on schema auth,public to anon,authenticated;
alter default privileges in schema public grant all on tables to anon,authenticated;alter default privileges in schema public grant all on functions to anon,authenticated;alter default privileges in schema public grant all on sequences to anon,authenticated;`);
await db.exec(fs.readFileSync(root+'/supabase/schema.sql','utf8'));
await db.exec(`insert into auth.users(id) values('${A}'),('${B}'),('${C}'),('${D}');insert into households(id,name) values('${H1}','One');insert into household_members(household_id,user_id,display_name,role,expires_at) values('${H1}','${A}','Kaleb','owner',null),('${H1}','${B}','Leah','caregiver',null),('${H1}','${D}','Sitter','guest',now()+interval '3 days');`);
await db.exec(fs.readFileSync(root+'/cards/supabase/schema.sql','utf8'));
await db.exec(fs.readFileSync(root+'/cards/supabase/reminders.sql','utf8'));await db.exec(fs.readFileSync(root+'/cards/supabase/rates.sql','utf8'));await db.exec(fs.readFileSync(root+'/cards/supabase/planner.sql','utf8'));
await db.exec(`insert into household_members(household_id,user_id,display_name) values('${H1}','${C}','Later helper')`);
const as=async(u,q)=>{try{await db.exec(`select set_config('request.jwt.claim.sub','${u||''}',false);set role ${u?'authenticated':'anon'}`);const r=await db.query(q);return{rows:r.rows,n:r.rows.length||r.affectedRows||0}}catch(e){return{err:e.message,n:0,rows:[]}}finally{await db.exec('reset role')}};
let r=await as(A,`insert into cards(id,household_id,owner_id,name,due_day,due_amount,balance,start_balance) values('${K}','${H1}','${A}','Blue Visa',31,50,1000,2000)`);ok('member adds a card',!r.err);
r=await as(B,'select * from cards');ok('spouse sees it',r.n===1);
for(const[n,u]of[['signed-out visitor',null],['pet sitter guest',D],['caregiver added to the pet app later',C]]){for(const t of['cards','card_payments','card_people','card_plan','plan_events','list_items']){r=await as(u,'select * from '+t);ok(n+' cannot read '+t,!!r.err||r.n===0)}
 r=await as(u,`insert into cards(household_id,name,due_day) values('${H1}','x',1)`);ok(n+' cannot add',!!r.err);r=await as(u,`update cards set balance=0`);ok(n+' cannot change',!!r.err||r.n===0);r=await as(u,`insert into card_people values('${H1}','${u||C}')`);ok(n+' cannot grant access',!!r.err)}
r=await as(A,`insert into card_people values('${H1}','${C}')`);ok('even a member cannot grant access from the app',!!r.err);
const pay=(id,u,am,s=true)=>as(u,`insert into card_payments(id,household_id,card_id,cycle,amount,paid_on,settles) values('${id}','${H1}','${K}','2027-01-01',${am},'2027-01-02',${s})`),bal=async()=>+(await db.query('select balance from cards')).rows[0].balance;
const P1='dddddddd-dddd-4ddd-8ddd-dddddddddddd',P2='eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',P3='ffffffff-ffff-4fff-8fff-ffffffffffff';
r=await pay(P1,B,50.25);ok('spouse pays; typed balance stays as the anchor',!r.err&&await bal()===1000);
r=await pay(P2,A,50);ok('second full payment for the same month refused, payment not added',!!r.err);
r=await pay(P3,A,100,false);ok('extra payment allowed',!r.err&&(await db.query('select 1 from card_payments')).rows.length===2);
r=await pay(P3,A,100,false);ok('resent payment does not double up',!!r.err);
r=await as(A,`delete from card_payments where id='${P1}'`);ok('undo works',!r.err&&r.n===1);
r=await as(A,`update card_payments set amount=1`);ok('payments cannot be rewritten',!!r.err);
r=await as(A,`delete from cards`);ok('cards cannot be hard-deleted',!!r.err);
r=await as(A,`insert into cards(household_id,name,due_day) values('${H1}','4111 1111 1111 1111',1)`);ok('card numbers refused as nicknames',!!r.err);
r=await as(A,`insert into cards(household_id,kind,name,due_day) values('${H1}','bill','Electric',5)`);ok('regular bill accepted',!r.err);
const at=async()=>+(await db.query('select balance_at from cards where id=$1',[K])).rows[0].balance_at;let a0=await at();await as(A,`update cards set apr=24.99 where id='${K}'`);ok('changing the rate keeps the balance date',await at()===a0);await as(B,`update cards set balance=1000 where id='${K}'`);ok('confirming the same balance refreshes its date',await at()>a0&&+(await db.query('select apr from cards where id=$1',[K])).rows[0].apr===24.99);
r=await as(A,`update cards set balance_at='2020-01-01'`);ok('balance date cannot be faked',!!r.err);r=await as(A,`insert into card_plan(household_id,monthly) values('${H1}',400)`);ok('member sets the plan',!r.err);r=await as(B,`insert into card_plan(household_id,monthly) values('${H1}',450) on conflict(household_id) do update set household_id=excluded.household_id,monthly=excluded.monthly`);ok('spouse changes the same plan',!r.err);r=await as(C,`update card_plan set monthly=1`);ok('outsider cannot change the plan',!!r.err||r.n===0);
r=await as(A,`insert into plan_events(household_id,title,day) values('${H1}','Dinner','2027-01-02')`);ok('member adds an event',!r.err);r=await as(A,`insert into list_items(household_id,list,title) values('${H1}','grocery','Milk')`);ok('member adds to a list',!r.err);
r=await as(B,'select * from plan_events');ok('spouse sees the event',r.n===1);r=await as(B,'update list_items set done=true');ok('spouse checks it off',!r.err&&r.n===1);
for(const u of[C,D,null]){let bad=false;for(const q of['select * from plan_events','select * from list_items','delete from plan_events','delete from list_items','update list_items set done=false',`insert into list_items(household_id,list,title) values('${H1}','todo','x')`,`insert into plan_events(household_id,title,day) values('${H1}','x','2027-01-01')`]){const z=await as(u,q);if(!z.err&&z.n)bad=true}ok('outsider locked out of events and lists',!bad)}
r=await as(B,'delete from list_items');ok('spouse can clear items',r.n===1);
const tk=async(u,x='')=>{const r=await as(u,`select my_bill_feed(${x}) t`);return r.err?null:r.rows[0].t};
const t1=await tk(A);ok('link is long, random and stable',/^[0-9a-f]{64}$/.test(t1)&&await tk(A)===t1&&await tk(B)!==t1);ok('guest, later caregiver and visitor get no link',!await tk(C)&&!await tk(D)&&!await tk(null));
r=await as(A,'select * from card_feeds');ok('links cannot be listed',!!r.err);r=await as(A,`select bill_feed('${t1}')`);ok('app users cannot call the feed directly',!!r.err);
const feed=async t=>(await db.query('select bill_feed($1) f',[t])).rows[0]?.f;let f=await feed(t1);ok('feed has bills but no amounts',f&&f.bills.length===2&&!/amount|balance|apr/.test(JSON.stringify(f)));const t2=await tk(A,'true');ok('reset kills the old link',!await feed(t1)&&!!await feed(t2));
const{buildFeed}=await import('../supabase/functions/bill-feed/feed.js'),bl=(x)=>({id:'i',name:'Visa, Blue',kind:'card',who:'Kaleb',due_day:31,autopay:false,track_from:'2026-12-01',paid:[],...x}),bf=(x,d)=>buildFeed([bl(x)],d,'20261228T000000Z');
let i=bf({},'2027-02-10');ok('missed bills move to today as LATE',(i.match(/LATE/g)||[]).length===4&&i.includes('DTSTART;VALUE=DATE:20270210'));ok('day 31 becomes Feb 28',i.includes('DTSTART;VALUE=DATE:20270228'));ok('paid month drops out',!bf({paid:['2027-02-01']},'2027-02-10').includes('20270228'));ok('commas escaped',i.includes('Visa\\, Blue'));ok('autopay has no alarm or LATE',!/VALARM|LATE/.test(bf({autopay:true},'2027-02-10')));ok('lines within 75 bytes',bf({name:'é'.repeat(40)},'2027-02-10').split('\r\n').every(l=>Buffer.byteLength(l)<=75));
console.log(`\n${pass} passed, ${fail} failed`);process.exit(fail?1:0)})();
