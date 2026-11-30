import test from 'node:test';
import assert from 'node:assert/strict';
import {readSettings,writeSettings,call} from '../src/api.js';

test('malformed storage does not break startup',()=>{
 globalThis.sessionStorage={getItem:()=>'{broken'};
 assert.deepEqual(readSettings(),{});
});
test('blocked browser storage is optional',()=>{
 globalThis.sessionStorage={getItem(){throw Error('blocked')},setItem(){throw Error('blocked')}};
 assert.deepEqual(readSettings(),{});
 assert.doesNotThrow(()=>writeSettings({}));
});
test('settings reject nonstring fields',()=>{
 globalThis.sessionStorage={getItem:()=>JSON.stringify({endpoint:[],key:123,model:'demo'})};
 assert.deepEqual(readSettings(),{});
});
test('API errors remain useful to the learner',async()=>{
 globalThis.fetch=async()=>({ok:false,json:async()=>({detail:[{msg:'invalid'}]})});
 await assert.rejects(call('/test'),/check the submitted values/);
 globalThis.fetch=async()=>({ok:false,json:async()=>{throw Error('html')}});
 await assert.rejects(call('/test'),/application services/);
});
test('API requests use the same-origin proxy',async()=>{
 globalThis.fetch=async(url,options)=>{
  assert.equal(url,'/api/health');assert.ok(options.signal);
  return {ok:true,json:async()=>({ok:true})};
 };
 assert.deepEqual(await call('/health'),{ok:true});
});

import {learningKey,appendAttempt,summarizeAttempts} from '../src/learning.js';
test('history preserves attempts and unresolved doubts without duplicate credit',()=>{
 const clause={id:'principal',source_text:'Principal amount: ₹200000.',value:'₹200000'};
 const key=learningKey(clause,'en');
 const good={status:'correct',scenario_id:0,tested_question:'How much?',mode:'basic',unresolved_doubts:[],demonstrated:true};
 let history=appendAttempt({},key,good,'I borrow ₹200000');
 history=appendAttempt(history,key,good,'I borrow ₹200000');
 history=appendAttempt(history,key,{...good,status:'uncertain',demonstrated:false,unresolved_doubts:['ambiguous']},'maybe');
 assert.equal(summarizeAttempts(history[key]).attempts,3);
 assert.deepEqual(summarizeAttempts(history[key]).demonstrated,['How much?']);
 assert.deepEqual(summarizeAttempts(history[key]).unresolved,['ambiguous']);
 assert.notEqual(key,learningKey(clause,'ta'));
 assert.notEqual(key,learningKey({...clause,value:'₹1'},'en'));
});

test('rewording the same criteria does not create additional demonstrated credit',()=>{
 const criteria={criteria:[{id:'borrowed_amount',expected:'200000',unit:'INR'}]};
 let h=appendAttempt({},'clause',{status:'correct',demonstrated:true,tested_question:'Context one',criteria},'I borrow ₹200000');
 h=appendAttempt(h,'clause',{status:'correct',demonstrated:true,tested_question:'Context two',criteria},'I borrow ₹200000');
 assert.equal(summarizeAttempts(h.clause).attempts,2);
 assert.equal(summarizeAttempts(h.clause).demonstrated.length,1);
});

import {cancelRequests} from '../src/api.js';
test('legacy browser secrets are deleted without being read or saved',()=>{
 let removed=0;
 globalThis.sessionStorage={removeItem:key=>{assert.equal(key,'ida-llm');removed++;},getItem:()=>assert.fail('must not read secrets'),setItem:()=>assert.fail('must not save secrets')};
 assert.deepEqual(readSettings(),{});writeSettings({key:'synthetic-secret'});assert.equal(removed,2);
});
test('End Session aborts pending API requests',async()=>{
 globalThis.fetch=(url,options)=>new Promise((resolve,reject)=>{options.signal.addEventListener('abort',()=>reject(new Error('cancelled')));});
 const request=call('/evaluate');cancelRequests();await assert.rejects(request,/cancelled/);
});
