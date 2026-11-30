import test from 'node:test';
import assert from 'node:assert/strict';
import { buildReport, spokenReport, statusText, doubtText } from '../src/report.js';
import { learningKey } from '../src/learning.js';
const clause = {id:'principal',label:'Loan amount',label_ta:'கடன் தொகை',source_text:'Principal amount: ₹200000.',value:'₹200000',found:true,page:1};
const attempt = (status, key='amount') => ({status, demonstrated:status==='correct', criteriaKey:key, question:`Scenario ${key}`, answer:'Synthetic answer', mode:'basic', doubts:status==='correct'?[]:['borrowed_amount']});
const report = entries => buildReport([clause],{[learningKey(clause,'en')]:entries},{principal:clause.value},'en');
test('empty report does not invent assessment or understanding',()=>{
 const d=report([]);assert.equal(d.attempts,0);assert.equal(d.demonstrated,0);assert.equal(d.rows[0].status,'notassessed');
});
test('repeated criteria count once while preserving each attempt',()=>{
 const d=report([attempt('correct'),attempt('correct')]);assert.equal(d.demonstrated,1);assert.equal(d.attempts,2);
});
test('a success in another scenario does not erase unresolved evidence',()=>{
 const d=report([attempt('misconception','fee'),attempt('correct','amount')]);assert.equal(d.unresolved,1);assert.equal(d.rows[0].unresolved[0].question,'Scenario fee');
});
test('reassessment resolves matching criteria and retains misconception history',()=>{
 const d=report([attempt('misconception'),attempt('correct')]);assert.equal(d.unresolved,0);assert.equal(d.rows[0].misconceptions.length,1);assert.deepEqual(d.rows[0].reassessed,['Scenario amount']);
});
test('later uncertainty remains visible alongside earlier demonstrated evidence',()=>{
 const d=report([attempt('correct'),attempt('uncertain')]);assert.equal(d.demonstrated,1);assert.equal(d.unresolved,1);assert.equal(d.rows[0].status,'uncertain');
});
test('language switching retains other-language history without transferring credit',()=>{
 const d=buildReport([clause],{[learningKey(clause,'en')]:[attempt('correct')]},{},'ta');assert.equal(d.demonstrated,0);assert.equal(d.rows[0].otherAttempts,1);assert.equal(d.rows[0].label,'கடன் தொகை');
});
test('missing source cannot be presented as confirmed',()=>{
 const d=buildReport([{...clause,found:false}],{}, {principal:'₹200000'},'en');assert.equal(d.confirmed,0);assert.ok(d.questions[0].includes('Loan amount'));
});
test('spoken report contains evidence, doubts, lender questions and disclaimer',()=>{
 const text=spokenReport(report([attempt('partial')]),'en');assert.ok(text.includes('Partially understood'));assert.ok(text.includes('Scenario amount'));assert.ok(text.includes('Questions to ask'));assert.ok(text.includes('does not recommend signing'));
});
test('report labels and fallback doubt text are localized without internal codes',()=>{
 assert.equal(statusText('misconception','ta'),'தவறான புரிதல்');assert.ok(doubtText('unparsed_or_ambiguous_answer','ta').includes('தெளிவு'));
});
