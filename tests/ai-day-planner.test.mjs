import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialState,stateSchema} from '../lib/model.ts';
import {readBackup} from '../lib/backups.ts';
import {defaultPlannerSettings,defaultTaskPlanning,scheduleDay,applyDayPlan} from '../lib/day-planner.ts';
import {buildAiRequest,aiRequestSchema,validateAiGuidance,aiPreviewIsFresh} from '../lib/ai-day-planner.ts';
import {GROQ_MODEL,createAiCooldown,requestGroqPlan,handleAiPlan,handleAiStatus} from '../lib/server/groq-planner.ts';

const date='2026-11-06',settings={...defaultPlannerSettings(),buffer:0,breakEvery:0};
const task=(id,planning={},more={})=>({id,title:id,due:date,priority:'medium',done:false,planning:{...defaultTaskPlanning(),...planning},...more});
const tasks=()=>[task('Study',{duration:90}),task('Groceries',{duration:45,travel:20,location:'Market'}),task('Dentist',{fixed:900,duration:30,travel:15,location:'Clinic'})];
const input=()=>buildAiRequest(date,'Study before lunch; groceries after lunch.',settings,tasks(),[],[]);
const advice=()=>({order:['Study','Groceries'],windows:[{taskId:'Study',earliestStart:0,latestFinish:720},{taskId:'Groceries',earliestStart:720,latestFinish:1440}],summary:'Study before lunch, then groceries.',warnings:[]});
const response=(value=advice(),finish_reason='stop')=>Response.json({choices:[{finish_reason,message:{content:JSON.stringify(value)}}]});
const deps=(overrides={})=>({authorize:async()=>({userId:'owner'}),key:()=> 'test-provider-key',reserve:()=>0,send:async()=>response(),...overrides});
const request=(value=input(),headers={})=>new Request('https://dung-life.example/api/ai/plan-day',{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://dung-life.example',...headers},body:JSON.stringify(value)});

test('AI payload contains selected planning details but strips private event titles and task notes',()=>{
 const done=task('Private completed title',{}, {done:true});
 const payload=buildAiRequest(date,'Study first',settings,[task('Study',{notes:'Private journal'}),done],[{id:'calendar-private-id',title:'Private appointment',location:'Private address',source:'google',start:600,end:660}],[{date,start:480,minutes:30,planner:{kind:'task',taskId:done.id}}]);
 assert.deepEqual(payload.busy,[{start:600,end:660},{start:480,end:510}]);
 assert.equal(payload.tasks.length,1);
 assert.equal(payload.tasks[0].planning.notes,undefined);
 assert.doesNotMatch(JSON.stringify(payload),/Private|calendar-private-id/);
});

test('request validation rejects excessive tasks, duplicate IDs and invalid dates',()=>{
 assert.equal(aiRequestSchema.safeParse({...input(),date:'2026-02-30'}).success,false);
 assert.equal(aiRequestSchema.safeParse({...input(),instructions:' '}).success,false);
 assert.equal(aiRequestSchema.safeParse({...input(),tasks:Array(21).fill(input().tasks[0])}).success,false);
 assert.equal(aiRequestSchema.safeParse({...input(),tasks:[input().tasks[0],input().tasks[0]]}).success,false);
});

test('AI cannot invent, omit, repeat or move fixed tasks',()=>{
 for(const order of [['Study'],['Study','Study'],['Study','New task'],['Study','Groceries','Dentist']])assert.throws(()=>validateAiGuidance({...advice(),order},input()));
 for(const windows of [
  [{taskId:'Dentist',earliestStart:0,latestFinish:720}],
  [{taskId:'Invented',earliestStart:0,latestFinish:720}],
  [advice().windows[0],advice().windows[0]],
  [{taskId:'Study',earliestStart:720,latestFinish:480}],
 ])assert.throws(()=>validateAiGuidance({...advice(),windows},input()));
 assert.throws(()=>validateAiGuidance({...advice(),duration:5},input()));
 assert.deepEqual(validateAiGuidance(advice(),input()),advice());
});

test('AI ordering changes flexible order, and the scheduler still checks time, travel and commitments',()=>{
 const busy=[{id:'class',title:'Class',start:570,end:660,location:'Campus',source:'manual'}];
 const reversed={...advice(),order:['Groceries','Study'],windows:[]};
 const ordered=scheduleDay(tasks(),settings,[],[],reversed);
 assert.equal(ordered.rows.find(r=>r.kind==='task').taskId,'Groceries');
 const plan=scheduleDay(tasks(),settings,busy,[],advice());
 assert.equal(plan.conflicts,false);
 const study=plan.rows.find(r=>r.kind==='task'&&r.taskId==='Study');
 const groceries=plan.rows.find(r=>r.kind==='task'&&r.taskId==='Groceries');
 const trip=plan.rows.find(r=>r.kind==='travel'&&r.taskId==='Groceries');
 assert.ok(study.end<=720);assert.equal(study.end-study.start,90);
 assert.ok(groceries.start>=720);assert.equal(groceries.end-groceries.start,45);
 assert.equal(trip.end-trip.start,20);
 assert.equal(plan.rows.find(r=>r.kind==='task'&&r.taskId==='Dentist').start,900);
 const active=[...busy,...plan.rows.filter(r=>r.kind==='task'||r.kind==='travel')].sort((a,b)=>a.start-b.start);
 for(let i=1;i<active.length;i++)assert.ok(active[i-1].end<=active[i].start);
});

test('impossible AI windows stay unscheduled instead of overriding task preferences or duration',()=>{
 const narrow={...advice(),windows:[{taskId:'Study',earliestStart:600,latestFinish:630}]};
 const plan=scheduleDay(tasks(),settings,[],[],narrow);
 assert.ok(plan.unscheduled.some(x=>x.task.id==='Study'));
 assert.ok(!plan.rows.some(x=>x.taskId==='Study'));
 const evening=scheduleDay([task('Study',{window:'evening'}),task('Groceries')],settings,[],[],advice());
 assert.ok(evening.unscheduled.some(x=>x.task.id==='Study'));
});

test('AI guidance persists with backups, while a subsequent rules-based save removes old guidance',()=>{
 const s=initialState();s.life.tasks=tasks();
 const plan=scheduleDay(s.life.tasks,settings,[],[],advice());
 applyDayPlan(s,date,plan,settings,'signature',false,advice());
 assert.deepEqual(readBackup(s).life.dayPlanner.days[date].ai,advice());
 assert.deepEqual(stateSchema.parse(s).life.dayPlanner.days[date].ai,advice());
 applyDayPlan(s,date,scheduleDay(s.life.tasks,settings,[]),settings,'new-signature',false);
 assert.equal(s.life.dayPlanner.days[date].ai,undefined);
});

test('task, calendar or instruction edits invalidate an AI response before save',()=>{
 const snapshot={signature:'original',googleLoaded:true,instructions:'Study first'};
 assert.equal(aiPreviewIsFresh(snapshot,'original',true,'Study first  '),true);
 assert.equal(aiPreviewIsFresh(snapshot,'changed',true,'Study first'),false);
 assert.equal(aiPreviewIsFresh(snapshot,'original',false,'Study first'),false);
 assert.equal(aiPreviewIsFresh(snapshot,'original',true,'Groceries first'),false);
 assert.equal(aiPreviewIsFresh({...snapshot,instructions:undefined},'original',true,'Any instructions'),true);
});

test('provider request uses bounded strict structured output and keeps the key out of its JSON',async()=>{
 let calls=0;
 const result=await requestGroqPlan(input(),'test-provider-key',async(url,options)=>{
  calls++;assert.equal(url,'https://api.groq.com/openai/v1/chat/completions');
  assert.equal(options.headers.Authorization,'Bearer test-provider-key');
  assert.equal(options.redirect,'error');assert.equal(options.cache,'no-store');
  assert.ok(options.signal instanceof AbortSignal);
  const body=JSON.parse(options.body);
  assert.equal(body.model,GROQ_MODEL);assert.equal(body.max_completion_tokens,2200);
  assert.equal(body.response_format.json_schema.strict,true);
  assert.deepEqual(body.response_format.json_schema.schema.properties.order.items.enum,['Study','Groceries']);
  assert.deepEqual(JSON.parse(body.messages[1].content),input());
  assert.doesNotMatch(options.body,/test-provider-key/);
  return response();
 });
 assert.equal(calls,1);assert.deepEqual(result,advice());
});

test('owner endpoint returns only validated advice and a no-store response',async()=>{
 const result=await handleAiPlan(request(),deps());
 assert.equal(result.status,200);
 assert.equal(result.headers.get('Cache-Control'),'private, no-store');
 assert.deepEqual(await result.json(),{advice:advice(),model:GROQ_MODEL});
});

test('signed-out, wrong-owner, missing-key and cross-site requests never reach Groq',async()=>{
 const send=async()=>assert.fail('Provider must not be called');
 for(const [authorize,status] of [[async()=>({error:'Sign in',status:401}),401],[async()=>({error:'Wrong owner',status:403}),403]]){
  assert.equal((await handleAiPlan(request(),deps({authorize,send}))).status,status);
  assert.equal((await handleAiStatus(deps({authorize,send}))).status,status);
 }
 assert.equal((await handleAiPlan(request(),deps({key:()=>undefined,send}))).status,503);
 assert.equal((await handleAiPlan(request(input(),{Origin:'https://other.example'}),deps({send}))).status,403);
 assert.equal((await handleAiPlan(request(input(),{'Sec-Fetch-Site':'cross-site'}),deps({send}))).status,403);
});

test('invalid, oversized and fixed-only input never reaches Groq',async()=>{
 const d=deps({send:async()=>assert.fail('Provider must not be called')});
 assert.equal((await handleAiPlan(request({...input(),tasks:[]}),d)).status,400);
 assert.equal((await handleAiPlan(request({...input(),tasks:[input().tasks[2]]}),d)).status,400);
 assert.equal((await handleAiPlan(request({...input(),instructions:'x'.repeat(33000)}),d)).status,413);
 assert.equal((await handleAiPlan(request(input(),{'Content-Type':'text/plain'}),d)).status,415);
 const broken=new Request('https://dung-life.example/api/ai/plan-day',{method:'POST',headers:{'Content-Type':'application/json'},body:'{bad'});
 assert.equal((await handleAiPlan(broken,d)).status,400);
});

test('setup check reports key presence without testing Groq or exposing the key',async()=>{
 for(const [key,configured] of [[()=>undefined,false],[()=> 'test-provider-key',true]]){
  const r=await handleAiStatus(deps({key,send:async()=>assert.fail('No inference for setup check')}));
  assert.equal(r.status,200);assert.deepEqual(await r.json(),{configured,model:GROQ_MODEL});
 }
});

test('provider quota and credential errors are redacted, with no automatic retry',async()=>{
 for(const code of [401,403,429,500]){
  let calls=0;
  const r=await handleAiPlan(request(),deps({send:async()=>{calls++;return new Response('private provider error test-provider-key',{status:code,headers:{'Retry-After':'80'}});}}));
  assert.equal(calls,1);assert.equal(r.status,code===429?429:503);
  if(code===429)assert.equal(r.headers.get('Retry-After'),'80');
  assert.doesNotMatch(await r.text(),/private provider error|test-provider-key/);
 }
});

test('invalid or truncated model outputs cannot reach the timetable',async()=>{
 for(const send of [async()=>response({...advice(),order:['Invented']}),async()=>response(advice(),'length'),async()=>Response.json({choices:[]}),async()=>new Response('{broken')]){
  const r=await handleAiPlan(request(),deps({send}));
  assert.equal(r.status,502);assert.match((await r.json()).error,/invalid suggestion/);
 }
 const network=await handleAiPlan(request(),deps({send:async()=>{throw new Error('test-provider-key');}}));
 assert.equal(network.status,503);assert.doesNotMatch(await network.text(),/test-provider-key/);
});

test('cooldown blocks repeated requests per owner and expires after thirty seconds',async()=>{
 let now=1000,calls=0;const reserve=createAiCooldown(()=>now);
 const d=deps({reserve,send:async()=>{calls++;return response();}});
 assert.equal((await handleAiPlan(request(),d)).status,200);
 const repeat=await handleAiPlan(request(),d);assert.equal(repeat.status,429);assert.equal(repeat.headers.get('Retry-After'),'30');assert.equal(calls,1);
 assert.equal(reserve('another-owner'),0);
 now+=30000;
 assert.equal((await handleAiPlan(request(),d)).status,200);assert.equal(calls,2);
});
