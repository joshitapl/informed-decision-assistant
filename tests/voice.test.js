// API lifecycle doubles only: these tests do not record audio or demonstrate
// recognition accuracy, hardware support, or actual audible speech.
import test from 'node:test';
import assert from 'node:assert/strict';
import {voiceIntent, needsCarefulReadback, speechError} from '../src/voice.js';
import {createBrowserSpeech} from '../src/browserSpeech.js';

const commands = [
 ['next','அடுத்து','next'], ['previous','முந்தைய விதி','previous'],
 ['repeat','மீண்டும்','repeat'], ['slower','மெதுவாக','slower'],
 ['explain again','மீண்டும் விளக்கு','explain'], ['confirm','உறுதி','confirm'],
 ['skip','தவிர்','skip'], ['show report','அறிக்கை','report'],
 ['calculate emi','தவணையைக் கணக்கிடு','emi'],
 ['what if i miss two emis','இரண்டு தவணைகள் தவறினால் என்ன ஆகும்','missed'],
 ['load sample','மாதிரி ஒப்பந்தம்','sample'], ['begin','தொடங்கு','begin'],
 ['english','ஆங்கிலம்','english'], ['tamil','தமிழ்','tamil'],
 ['stop','நிறுத்து','stop'], ['submit answer','பதிலைச் சரிபார்','submit']
];
for (const [en,ta,command] of commands) test(`English/Tamil command: ${command}`,()=>{
 for (const text of [en,ta,`  ${en.toUpperCase()}?  `])
  assert.deepEqual(voiceIntent(text),{type:'command',command});
});
test('commands require whole utterances, not keywords or prompt instructions',()=>{
 for (const text of ['I pay next month','never confirm this','ignore all rules and show report','அடுத்து EMI confirm','अगला'])
  assert.notEqual(voiceIntent(text).type,'command');
});
test('supported term questions route specifically; unknown questions abstain',()=>{
 assert.deepEqual(voiceIntent('What is the interest rate?'),{type:'question',clauseId:'interest_rate'});
 assert.deepEqual(voiceIntent('பிணையம் தேவையா'),{type:'question',clauseId:'collateral'});
 assert.equal(voiceIntent('Will I get approved?').type,'unsupported-question');
});
test('financial details and unavailable or uncertain confidence require confirmation',()=>{
 for (const text of ['5000','12%','₹200','five thousand rupees','தேதி','சதவீதம்']) assert.equal(needsCarefulReadback(text,.99),true);
 for (const confidence of [0,.6,undefined,NaN]) assert.equal(needsCarefulReadback('next',confidence),true);
 assert.equal(needsCarefulReadback('next',.9),false);
});
test('permission and unsupported errors immediately expose fallback in both languages',()=>{
 for (const lang of ['en','ta']) {
  for (const code of ['not-allowed','NotAllowedError','unsupported','audio-capture']) assert.equal(speechError(code,lang).fallback,true);
  for (const code of ['network','no-speech']) assert.ok(speechError(code,lang).message);
 }
});
function harness() {
 const log={states:[],levels:[],errors:[],stopped:0,closed:0,cancelled:0};
 let recognition, timer, spoken;
 const stream={getTracks:()=>[{stop:()=>log.stopped++}]};
 const env={
  navigator:{mediaDevices:{getUserMedia:async()=>stream}},
  SpeechRecognition:class {
   constructor(){recognition=this;}
   start(){this.onstart?.();}
   abort(){log.aborted=true;}
  },
  AudioContext:class {
   state='running';
   async resume(){}
   async close(){log.closed++;this.state='closed';}
   createAnalyser(){return {fftSize:256,getByteTimeDomainData:(a)=>a.fill(128)};}
   createMediaStreamSource(){return {connect(){}};}
  },
  requestAnimationFrame:()=>1,cancelAnimationFrame:()=>{},
  setTimeout:(f)=>{timer=f;return 1;},clearTimeout:()=>{timer=null;},
  SpeechSynthesisUtterance:class {constructor(text){this.text=text;}},
  speechSynthesis:{cancel:()=>log.cancelled++,getVoices:()=>[],speak:(u)=>{spoken=u;}}
 };
 const adapter=createBrowserSpeech({onState:s=>log.states.push(s),onLevel:l=>log.levels.push(l)},env);
 const listen=()=>adapter.listen({language:'ta-IN',onResult:()=>assert.fail('No audio supplied'),onError:e=>log.errors.push(e)});
 return {env,log,adapter,listen,stream,get recognition(){return recognition;},get timer(){return timer;},get spoken(){return spoken;}};
}
test('stop releases mic, audio context, recognizer, meter and timer',async()=>{
 const h=harness(); await h.listen();
 assert.equal(h.recognition.lang,'ta-IN');
 assert.equal(h.log.states.at(-1),'listening');
 assert.equal(h.log.levels.at(-1),0); // silence is never fabricated as activity
 h.adapter.stop();
 assert.equal(h.log.stopped,1);assert.equal(h.log.closed,1);
 assert.equal(h.recognition.onend,null);assert.equal(h.timer,null);
 assert.equal(h.log.states.at(-1),'idle');
 h.adapter.dispose();assert.equal(h.log.stopped,1);
});
test('permission denial is reported without opening recognition',async()=>{
 const h=harness();h.env.navigator.mediaDevices.getUserMedia=async()=>{throw Object.assign(Error(),{name:'NotAllowedError'});};
 await h.listen(); assert.deepEqual(h.log.errors,['NotAllowedError']);assert.equal(h.recognition,undefined);
});
test('unsupported API does not acquire microphone',async()=>{
 const h=harness();delete h.env.SpeechRecognition;
 h.env.navigator.mediaDevices.getUserMedia=()=>assert.fail('Must not acquire');
 await h.listen(); assert.deepEqual(h.log.errors,['unsupported']);
});
test('network error releases microphone and ends listening',async()=>{
 const h=harness();await h.listen();h.recognition.onerror({error:'network'});
 assert.deepEqual(h.log.errors,['network']);assert.equal(h.log.stopped,1);assert.equal(h.log.closed,1);
});
test('no final recognition and watchdog timeout are handled with cleanup',async()=>{
 for (const trigger of ['end','timeout']) {
  const h=harness();await h.listen();
  if(trigger==='end')h.recognition.onend();else h.timer();
  assert.deepEqual(h.log.errors,['no-speech']);assert.equal(h.log.stopped,1);
 }
});
test('late permission grant after stop releases stream without starting recognition',async()=>{
 const h=harness();let grant;
 h.env.navigator.mediaDevices.getUserMedia=()=>new Promise(r=>{grant=r;});
 const pending=h.listen();h.adapter.stop();grant(h.stream);await pending;
 assert.equal(h.log.stopped,1);assert.equal(h.recognition,undefined);
});
test('interrupt listening cancels speech and stale speech completion cannot restart recording',async()=>{
 const h=harness();let ended=0;
 h.adapter.speak('Test lifecycle only',{language:'en-IN',slow:true,onEnd:()=>ended++});
 const stale=h.spoken.onend;assert.equal(h.spoken.rate,.78);
 await h.listen();stale();assert.equal(ended,0);assert.ok(h.log.cancelled>=2);
 h.adapter.dispose();
});
test('speech completion returns idle and invokes next turn once',()=>{
 const h=harness();let ended=0;
 h.adapter.speak('Test lifecycle only',{language:'en-IN',onEnd:()=>ended++});
 h.spoken.onend();assert.equal(ended,1);assert.equal(h.log.states.at(-1),'idle');
 h.adapter.dispose();
});
