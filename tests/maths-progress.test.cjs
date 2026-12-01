const test=require('node:test');
const assert=require('node:assert/strict');
const {merge,normalize,stable}=require('../maths-progress.js');
function attempt(overrides={}){return {id:'a',startedAt:100,updatedAt:101,week:1,ids:[0,1],phase:'solve',answers:{0:2},first:null,flagged:{1:true},deadline:999999,...overrides}}
test('empty device restores answers, flags, deadline and first-attempt work',()=>{
 const source={session:attempt({phase:'check',first:{0:1}}),history:[]};
 const result=merge({},source);
 assert.equal(result.session.deadline,999999);
 assert.equal(result.session.answers[0],2);
 assert.equal(result.session.first[0],1);
 assert.equal(result.session.flagged[1],true);
});
test('completed attempts cannot regress when a stale device uploads a draft',()=>{
 const done={session:attempt({phase:'done',updatedAt:200,answers:{0:4},first:{0:1}})};
 const draft={session:attempt({updatedAt:300,answers:{0:0}})};
 assert.equal(merge(done,draft).session.phase,'done');
 assert.equal(merge(draft,done).session.answers[0],4);
});
test('same-attempt edits use the latest saved revision, deterministically',()=>{
 const a={session:attempt()}, b={session:attempt({updatedAt:200,answers:{0:3}})};
 assert.equal(merge(a,b).session.answers[0],3);
 assert.equal(stable(merge(a,b)),stable(merge(b,a)));
 assert.equal(stable(merge(merge(a,b),b)),stable(merge(a,b)));
});
test('independent attempts and history survive merging from both devices',()=>{
 const a={session:attempt(),history:[{id:'old',week:1,total:8,first:3,checked:5,at:'2026-11-01',answers:{0:2}}]};
 const b={session:attempt({id:'b',startedAt:200}),history:a.history};
 const result=merge(a,b);
 assert.equal(result.session.id,'b');assert.equal(result.archivedSessions[0].id,'a');
 assert.equal(result.history.length,1);assert.equal(result.history[0].answers[0],2);
});
test('legacy attempts receive stable identities; malformed remote records are rejected',()=>{
 const old=attempt();delete old.id;delete old.updatedAt;delete old.startedAt;
 assert.equal(normalize({session:old}).session.id,normalize({session:old}).session.id);
 for(const bad of [null,[],{history:{}},{session:attempt({ids:[999]})},{session:attempt({phase:'bad'})}])assert.throws(()=>normalize(bad));
});
test('records combine current, archived and detailed history without duplicating attempts',()=>{
 const saved={session:attempt({id:'current'}),archivedSessions:[attempt({id:'old',phase:'done'})],history:[{id:'old',week:1,total:2,first:1,checked:2,at:'2026-11-01',ids:[0,1],answers:{0:2,1:1}}]};
 const rows=require('../maths-progress.js').records(saved);
 assert.equal(rows.length,2);assert.equal(rows.find(r=>r.key==='old').summary.checked,2);
});
test('legacy score-only attempts remain visible without inventing missing answers',()=>{
 const rows=require('../maths-progress.js').records({history:[{week:1,total:8,first:6,checked:6,at:'2026-11-01'}]});
 assert.equal(rows.length,1);assert.equal(rows[0].attempt,null);assert.equal(rows[0].summary.checked,6);
});
test('mistakes include unanswered and corrected questions; unfinished attempts are excluded',()=>{
 const questions=[{a:2},{a:1}];
 const saved={session:attempt({phase:'done',first:{0:0},answers:{0:2}})};
 const rows=require('../maths-progress.js').mistakes(saved,questions);
 assert.equal(rows.length,2);assert.equal(rows.find(r=>r.id===0).needsPractice,false);assert.equal(rows.find(r=>r.id===1).needsPractice,true);
 assert.equal(require('../maths-progress.js').mistakes({session:attempt()},questions).length,0);
});
test('parent-preview classification survives stale cloud merges and can be reversed',()=>{
 const source={session:attempt({phase:'done',answers:{0:0}})};
 const tagged={...source,attemptTags:{a:{preview:true,updatedAt:100}}};
 const merged=merge(tagged,source);
 assert.equal(require('../maths-progress.js').records(merged)[0].preview,true);
 assert.equal(require('../maths-progress.js').mistakes(merged,[{a:2},{a:1}]).length,0);
 const restored=merge(merged,{...source,attemptTags:{a:{preview:false,updatedAt:200}}});
 assert.equal(require('../maths-progress.js').records(restored)[0].preview,false);
 assert.equal(require('../maths-progress.js').mistakes(restored,[{a:2},{a:1}]).length,2);
});

test('two practice parts cover every new question once and recognize saved attempts',()=>{
 const {legacyParts:parts,partForIds,nextPart}=require('../maths-progress.js');
 assert.deepEqual(parts.map(part=>part.ids.length),[4,5]);
 assert.deepEqual(parts.flatMap(part=>part.ids),[12,13,14,15,16,17,18,19,20]);
 assert.equal(partForIds(parts[1].ids).id,'part-2');
 const first={session:attempt({ids:parts[0].ids,phase:'done'})};
 assert.equal(nextPart(first),'maths-1-week-1');
 first.attemptTags={a:{preview:true,updatedAt:1}};
 assert.equal(nextPart(first),'maths-1-week-1');
});



test('four weeks cover all 35 new questions exactly once with checking only in Weeks 1–2',()=>{
 const {parts}=require('../maths-progress.js');
 assert.deepEqual(parts.map(p=>p.ids.length),[9,9,8,9]);
 assert.deepEqual(parts.flatMap(p=>p.ids),Array.from({length:35},(_,i)=>21+i));
 assert(parts.every(p=>p.minutes===20));assert.deepEqual(parts.map(p=>p.checkMinutes),[5,5,0,0]);
});
test('new and historical question answers merge without loss in either direction',()=>{
 const old={session:attempt({phase:'done',answers:{0:2},first:{0:0}})};
 const fresh={session:attempt({id:'new',startedAt:200,ids:[47,48,49,50,51,52,53,54,55],answers:{55:2}})};
 for(const result of [merge(old,fresh),merge(fresh,old)]){
 assert.equal(result.session.answers[55],2);
 assert.equal(result.archivedSessions[0].answers[0],2);
 }
 assert.throws(()=>normalize({session:attempt({ids:[56]})}));
});
