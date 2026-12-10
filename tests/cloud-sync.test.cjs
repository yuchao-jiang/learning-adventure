const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../cloud-sync.js'), 'utf8');
function storage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return { getItem: k => values.get(k) ?? null, setItem: (k, v) => values.set(k, String(v)),
    removeItem: k => values.delete(k), key: i => [...values.keys()][i], get length() { return values.size; } };
}
const sessionKey = 'adventure-cloud-session-v1', deviceKey = 'adventure-cloud-device-v1';
const token = 'a'.repeat(64);
async function setup(child, local, remote, options = {}) {
  const localStorage = options.localStorage || storage(local);
  const sessionStorage = options.sessionStorage || storage(options.locked ? {} : { [sessionKey]: JSON.stringify({ token, expiresAt: Date.now() + 100000, endpoint: 'https://sync.test' }) });
  let reloads = 0; const writes = [], requests = [], scheduled=[],events={},created=[],reloadPositions=[];
  const element = () => {
    const listeners = {}, password = { value: 'test-family-passphrase' }, remember = { checked: !!options.remember };
    const item={ style: {}, append() {}, setAttribute(name,value) {this[name]=value}, remove() {},
      addEventListener(name, callback) { listeners[name] = callback; },
      querySelector(selector) { return selector.includes('passphrase') ? password : remember; },
      showModal() { this.returnValue = options.cancel ? 'cancel' : 'unlock'; listeners.close(); }
    };created.push(item);return item;
  };
  const window = {...(options.little?{LittlePracticeProgress:require('../little-practice-progress.js')}:{}),...(options.prince?{PrinceProgress:require('../prince-progress.js')}:{}),...(options.tripWishes?{TripWishes:require('../trip-wishes.js')}:{}),...(options.weekly?{ThinkingProgress:require('../thinking-progress.js'),ReadingProgress:require('../reading-progress.js'),WeeklyReviewProgress:require('../weekly-review-progress.js')} : {}),dispatchEvent(){},...(options.picnic?{PicnicProgress:require('../picnic-progress.js')}:{}),...(options.garden?{GardenProgress:require('../garden-progress.js')}:{}),...(options.pony?{PonyProgress:require('../pony-progress.js')}:{}),...(options.firstPractice?{EmilyPractice:require('../emily-practice.js')}:{}), ADVENTURE_SYNC_URL: options.url || 'https://sync.test', addEventListener(name,callback) { events[name]=callback; } };
  const context = {Event, AdventureMaths: require('../maths-progress.js'), window, localStorage, sessionStorage, document: { body: { dataset: { learner: child, activity: options.englishPage?'english':options.mathsPage?'maths':'' }, append() {} },
    createElement: element, getElementById: id=>created.find(item=>item.id===id)||element(),addEventListener(name,callback){events[name]=callback},visibilityState:'visible' }, location: { reload() { reloads++;reloadPositions.push(writes.length); } },
    setTimeout:(fn)=>{scheduled.push(fn);return scheduled.length},clearTimeout(){},setInterval(){}, fetch: async (url, fetchOptions) => {
      requests.push({ url, method: fetchOptions.method, headers: fetchOptions.headers });
      if(options.offline)throw Error('Offline');
      if(options.unauthorized)return {ok:false,status:401,json:async()=>({storage:'private-d1-v1',error:'Cloud session expired'})};
      if(url.endsWith('/session') || url.endsWith('/sessions'))return {ok:true,json:async()=>({storage:'private-d1-v1',token,expiresAt:Date.now()+30*86400000})};
      if (fetchOptions.method === 'POST') { if(options.conflictOnce){options.conflictOnce=false;return {ok:false,status:409,json:async()=>({storage:'private-d1-v1',error:'Newer save found'})}}const payload=JSON.parse(fetchOptions.body);writes.push(payload);if(options.liveRemote)remote=payload.data; return { ok: true, json: async () => ({ sha: 'new', storage: 'private-d1-v1' }) }; }
      return { ok: true, json: async () => ({ exists: true, sha: 'old', data: { data: remote }, ...(options.legacy ? {} : { storage: 'private-d1-v1' }) }) };
    } };
  vm.runInNewContext(source, context);
  if (!options.locked) await window.adventureCloudLoad();
  return { localStorage, sessionStorage, window, writes, requests,events,scheduled, reloads: () => reloads,reloadPositions,document:context.document,status:()=>created.find(item=>item.id==='cloud-sync-status') };
}
test('remote Jason drafts cannot overwrite locally submitted answers', async () => {
  const app = await setup('jason', { 'jason-reading-v1': JSON.stringify({ '1-1': { answer: 'B' }, _submitted: { 1: { correct: 1 } } }) },
    { answers: JSON.stringify({ '1-1': { answer: 'A' } }), notes: {} });
  assert.equal(JSON.parse(app.localStorage.getItem('jason-reading-v1'))['1-1'].answer, 'B');
  await app.window.adventureCloudSave();
  assert.equal(JSON.parse(app.writes[0].data.answers)['1-1'].answer, 'B');
  assert.equal(app.writes[0].sha, 'old');
});
test('remote submissions restore answers, merge history, and trigger no reload once stable', async () => {
  const event = { type: 'save', at: '2026-11-01' };
  const app = await setup('jason', { 'jason-reading-v1': JSON.stringify({ _history: { 1: [event] } }) },
    { answers: JSON.stringify({ '1-1': { answer: 'A' }, _submitted: { 1: { correct: 1 } }, _history: { 1: [event] } }), notes: {} });
  const saved = JSON.parse(app.localStorage.getItem('jason-reading-v1'));
  assert.equal(saved['1-1'].answer, 'A');
  assert.equal(saved._history[1].length, 1);
  const before = app.reloads();
  await app.window.adventureCloudLoad();
  assert.equal(app.reloads(), before);
});
test('Emily saves the exact progress key and preserves completed answers', async () => {
  const app = await setup('emily', { 'emily-other-v2': 'unrelated', 'emily-adventure-v2': JSON.stringify({ version: 2, answers: { e1: { value: 1, checked: true } } }) },
    { raw: JSON.stringify({ version: 2, answers: { e1: { value: 0, checked: false }, e2: { value: 0, checked: true } } }) });
  await app.window.adventureCloudSave();
  const saved = JSON.parse(app.writes[0].data.raw);
  assert.equal(saved.answers.e1.value, 1);
  assert.equal(saved.answers.e2.checked, true);
  assert.equal(app.writes[0].data.storageKey, 'emily-adventure-v2');
});

test('locked pages make no automatic cloud requests; unlock authenticates reads', async () => {
 const app = await setup('jason', {}, { answers: '{}', notes: {} }, { locked: true });
 assert.equal(app.requests.length, 0);
 await app.window.adventureCloudLoad();
 assert.equal(app.requests.length, 2);
 assert.equal(app.requests[0].headers['X-Family-Pin'], 'test-family-passphrase');
 assert.equal(app.requests[1].headers.Authorization, 'Bearer ' + token);
 await app.window.adventureCloudLock();
 assert.equal(app.sessionStorage.getItem(sessionKey), null);
});
test('cancelling unlock never reads or writes cloud progress', async () => {
 const app = await setup('emily', {}, {}, { locked: true, cancel: true });
 await app.window.adventureCloudLoad();
 assert.equal(await app.window.adventureCloudSave(), false);
 assert.equal(app.requests.length, 0);
});
test('a new locked Jason device shows a recovery action outside collapsed parent settings',async()=>{
 const app=await setup('jason',{}, {},{locked:true});
 await waitSync();
 const action=app.document.getElementById('restore-cloud-progress');
 assert.equal(action.hidden,false);
 assert.equal(action.textContent,'Connect saved progress');
 assert.equal(app.requests.length,0);
 await app.window.adventureCloudLoad();
 await waitSync();
 assert.equal(action.hidden,true);
});
test('a fresh device restores all three weeks from private cloud without losing local attempts',async()=>{
 const Maths=require('../maths-progress.js'),Reading=require('../reading-progress.js'),Thinking=require('../thinking-progress.js'),Review=require('../weekly-review-progress.js'),Weekly=require('../weekly-progress.js');
 const row=(id,setId)=>({id,setId,phase:'done',ids:['q'],answers:{q:{initial:0,value:0,at:1}},flags:{},time:{},startedAt:1,updatedAt:2,finishedAt:2});
 const state=(prefix,ids)=>JSON.stringify({version:1,attempts:Object.fromEntries(ids.map((set,i)=>[prefix+i,row(prefix+i,set)]))});
 const sessions=[1,2,3].map(w=>({id:'maths-'+w,ids:Maths.parts.find(p=>p.id==='maths-1-week-'+w).ids,week:1,phase:'done',answers:{},first:{},flagged:{},startedAt:w,updatedAt:w+1,deadline:10}));
 const app=await setup('jason',{[Review.KEY]:state('local',['extra-week-1-maths'])},{answers:'{}',maths:JSON.stringify({session:sessions[2],archivedSessions:sessions.slice(0,2),history:[]}),readingPaper1:state('english',['english-1-week-1','english-1-week-2','english-1-week-3']),thinking:state('thinking',['oc1','oc2','oc3']),weeklyReview:state('review',['review-maths','review-english','review-thinking','review-week-2-maths','review-week-2-english','review-week-2-thinking'])},{weekly:true,englishPage:true,liveRemote:true});
 await waitSync();
 const progress=Weekly.read(app.localStorage,{maths:Maths,reading:Reading,thinking:Thinking,review:Review});
 assert.deepEqual(progress.finished,[6,6,3,0]);
 assert(Review.load(app.localStorage).attempts.local0);
 assert.equal(Object.keys(Thinking.load(app.localStorage).attempts).length,3);
});
test('legacy public endpoints are refused and cannot receive a new save', async () => {
 const app = await setup('jason', {}, { answers: '{}', notes: {} }, { legacy: true });
 assert.equal(await app.window.adventureCloudSave(), false);
 assert.equal(app.writes.length, 0);
});
test('all read and write requests include credentials', async () => {
 const app = await setup('jason', {}, { answers: '{}', notes: {} });
 assert.equal(await app.window.adventureCloudSave(), true);
 assert.ok(app.requests.some(r => r.method === 'POST'));
 assert.ok(app.requests.every(r => r.headers.Authorization === 'Bearer ' + token));
});

test('failed authentication clears the tab credential and preserves local work', async () => {
 const app = await setup('jason', { 'jason-reading-v1': '{"draft":"keep"}' }, {}, { unauthorized: true });
 assert.equal(app.sessionStorage.getItem(sessionKey), null);
 assert.equal(app.localStorage.getItem('jason-reading-v1'), '{"draft":"keep"}');
 assert.equal(app.writes.length, 0);
});
test('insecure HTTP endpoints cannot receive credentials or progress', async () => {
 const app = await setup('jason', {}, {}, { url: 'http://sync.test' });
 await app.window.adventureCloudLoad();
 assert.equal(await app.window.adventureCloudSave(), false);
 assert.equal(app.requests.length, 0);
});

test('remembered devices unlock automatically in a new tab without keeping the passphrase', async () => {
 const first = await setup('jason', {}, { answers: '{}', notes: {} }, { locked: true, remember: true });
 await first.window.adventureCloudLoad();
 const saved = first.localStorage.getItem(deviceKey);
 assert.equal(JSON.parse(saved).token, token);
 assert.doesNotMatch(saved, /test-family-passphrase/);
 assert.equal(first.sessionStorage.getItem(sessionKey), null);
 const next = await setup('emily', {}, { raw: '{"version":2,"answers":{}}' }, { localStorage: first.localStorage, sessionStorage: storage() });
 assert.ok(next.requests.length > 0);
 assert.ok(next.requests.every(r => !r.headers['X-Family-Pin']));
});
test('unchecked remember stays in the tab; expired device tokens are not sent', async () => {
 const app = await setup('jason', {}, { answers: '{}', notes: {} }, { locked: true });
 await app.window.adventureCloudLoad();
 assert.equal(app.localStorage.getItem(deviceKey), null);
 assert.ok(app.sessionStorage.getItem(sessionKey));
 const old = storage({ [deviceKey]: JSON.stringify({ token, expiresAt: 0, endpoint: 'https://sync.test' }) });
 const expired = await setup('jason', {}, {}, { locked: true, localStorage: old });
 assert.equal(expired.requests.length, 0);
 assert.equal(old.getItem(deviceKey), null);
});
test('locking a remembered device removes the token and revokes it on the server', async () => {
 const app = await setup('jason', {}, { answers: '{}', notes: {} }, { locked: true, remember: true });
 await app.window.adventureCloudLoad();
 await app.window.adventureCloudLock();
 assert.equal(app.localStorage.getItem(deviceKey), null);
 assert.ok(app.requests.some(r => r.url.endsWith('/session') && r.method === 'DELETE' && r.headers.Authorization));
});
test('forget all devices reauthenticates the parent without persisting the passphrase', async () => {
 const app = await setup('jason', {}, { answers: '{}', notes: {} });
 await app.window.adventureCloudForgetAll();
 const request = app.requests.find(r => r.url.endsWith('/sessions'));
 assert.equal(request.method, 'DELETE');
 assert.equal(request.headers['X-Family-Pin'], 'test-family-passphrase');
 assert.equal(app.sessionStorage.getItem(sessionKey), null);
});

test('reading-page saves preserve maths answers that exist only in the cloud', async () => {
 const maths={history:[],session:{id:'cloud-attempt',startedAt:100,updatedAt:101,week:1,ids:[0],phase:'solve',answers:{0:2},first:null,flagged:{},deadline:Date.now()+600000}};
 const app=await setup('jason', {}, {answers:'{}',notes:{},maths:JSON.stringify(maths)});
 await app.window.adventureCloudSave();
 const saved=JSON.parse(app.writes[0].data.maths);
 assert.equal(saved.session.answers[0],2);
 assert.equal(saved.session.id,'cloud-attempt');
});
test('old reading-only cloud records keep local maths progress when saving', async () => {
 const maths={history:[],session:{id:'device-attempt',startedAt:100,updatedAt:101,week:1,ids:[0],phase:'solve',answers:{0:3},first:null,flagged:{},deadline:Date.now()+600000}};
 const app=await setup('jason', {'jason-maths-two-weeks-v1':JSON.stringify(maths)}, {answers:'{}',notes:{}});
 await app.window.adventureCloudSave();
 assert.equal(JSON.parse(app.writes[0].data.maths).session.answers[0],3);
});

const waitSync=async()=>{for(let i=0;i<30;i++)await new Promise(resolve=>setImmediate(resolve))};
const mathsRecord=()=>JSON.stringify({history:[],session:{id:'auto-attempt',startedAt:100,updatedAt:101,week:1,ids:[0],phase:'solve',answers:{0:2},first:null,flagged:{},deadline:9999999999999}});
test('maths automatically uploads existing local work on opening without a Save button',async()=>{
 const app=await setup('jason',{'jason-maths-two-weeks-v1':mathsRecord()},{answers:'{}',notes:{}},{mathsPage:true});
 await waitSync();assert.ok(app.writes.length>0);assert.equal(JSON.parse(app.writes.at(-1).data.maths).session.answers[0],2);
});
test('maths retries saved offline work when online again and reloads on focus',async()=>{
 const options={mathsPage:true,offline:true};
 const app=await setup('jason',{'jason-maths-two-weeks-v1':mathsRecord()},{answers:'{}',notes:{}},options);
 await waitSync();assert.equal(app.writes.length,0);
 options.offline=false;await app.events.online();await waitSync();assert.ok(app.writes.length>0);
 const before=app.requests.length;await app.events.focus();await waitSync();assert.ok(app.requests.length>before);
});
test('locked maths pages never silently log in or upload work',async()=>{
 const app=await setup('jason',{'jason-maths-two-weeks-v1':mathsRecord()},{answers:'{}',notes:{}},{mathsPage:true,locked:true});
 await waitSync();await app.events.online();await waitSync();assert.equal(app.requests.length,0);
});

test('child maths cannot open a parent login through its load action',async()=>{
 const app=await setup('jason',{}, {answers:'{}',notes:{}},{mathsPage:true,locked:true});
 await app.window.adventureCloudLoad();await waitSync();
 assert.equal(app.requests.length,0);
});

test('Rainbow Rescue progress joins Emily private snapshot and survives cross-device restore',async()=>{
 const rainbow=JSON.stringify({step:1,solved:[true],hints:[true],attemptId:'rescue',updatedAt:10});
 const app=await setup('emily',{}, {raw:null,rainbow});assert.equal(JSON.parse(app.localStorage.getItem('emily-rainbow-v1')).solved[0],true);
 await app.window.adventureCloudSave();assert.equal(JSON.parse(app.writes.at(-1).data.rainbow).attemptId,'rescue');
});
test('a new Rainbow attempt does not erase the saved newer attempt',async()=>{
 const current=JSON.stringify({step:0,solved:[],attemptId:'new',updatedAt:20});const old=JSON.stringify({step:6,solved:[true,true,true,true,true,true],attemptId:'old',updatedAt:10});
 const app=await setup('emily',{'emily-rainbow-v1':current},{raw:null,rainbow:old});await app.window.adventureCloudSave();assert.equal(JSON.parse(app.writes.at(-1).data.rainbow).attemptId,'new');assert.equal(JSON.parse(app.writes.at(-1).data.rainbow).step,0);
});

test('Emily deliberately reopened answers retain newer revisions across cloud saves',async()=>{
 const raw=JSON.stringify({version:2,answers:{'e-1':{value:1,checked:false,hint:false,updatedAt:20}}});
 const remote=JSON.stringify({version:2,answers:{'e-1':{value:0,checked:true,hint:false,updatedAt:10}}});
 const app=await setup('emily',{'emily-adventure-v2':raw},{raw:remote});await app.window.adventureCloudSave();assert.equal(JSON.parse(app.writes.at(-1).data.raw).answers['e-1'].value,1);assert.equal(JSON.parse(app.writes.at(-1).data.raw).answers['e-1'].checked,false);
});

test('learning-page saves retain piano data and other private snapshot extensions for Emily',async()=>{const piano=JSON.stringify({version:1,days:{'2026-11-01':{at:'2026-11-01T10:00:00Z',tasks:['piece']}}});const app=await setup('emily',{}, {raw:JSON.stringify({version:2,answers:{}}),piano,extraPrivateField:'retain'});await app.window.adventureCloudSave();assert.equal(app.writes.at(-1).data.piano,piano);assert.equal(app.writes.at(-1).data.extraPrivateField,'retain')});
test('Jason reading saves preserve piano data that exists only in private cloud',async()=>{const piano='{"version":1,"days":{}}';const app=await setup('jason',{}, {answers:'{}',piano});await app.window.adventureCloudSave();assert.equal(app.writes.at(-1).data.piano,piano)});


const completedSet2=()=>{const record=JSON.parse(mathsRecord());record.session={...record.session,id:'completed-set-2',ids:[16,17,18,19,20],phase:'done',answers:{16:2,17:0,18:1,19:4,20:3},first:{16:2,17:0,18:1,19:4,20:3}};record.history=[{id:'completed-set-2',week:1,total:5,first:5,checked:5,at:'2026-11-16T10:00:00Z',ids:[16,17,18,19,20],answers:record.session.answers,firstAnswers:record.session.first}];return JSON.stringify(record)};
test('opening Jason roadmap recovers completed Set 2 before reloading its display',async()=>{const app=await setup('jason',{'jason-maths-two-weeks-v1':completedSet2()},{answers:'{}',notes:{},piano:'keep-piano'},{liveRemote:true});await waitSync();assert.equal(app.writes.length,1);assert.equal(JSON.parse(app.writes[0].data.maths).session.id,'completed-set-2');assert.equal(app.writes[0].data.piano,'keep-piano');assert(app.reloadPositions.every(writes=>writes>0));});
test('a second maths device restores all Set 2 answers from the recovered cloud snapshot',async()=>{const source=await setup('jason',{'jason-maths-two-weeks-v1':completedSet2()},{answers:'{}',notes:{}},{liveRemote:true});await waitSync();const receiver=await setup('jason',{},source.writes.at(-1).data,{mathsPage:true,liveRemote:true});await waitSync();const restored=JSON.parse(receiver.localStorage.getItem('jason-maths-two-weeks-v1'));assert.equal(restored.session.phase,'done');assert.equal(restored.session.answers[20],3);assert.equal(restored.history[0].checked,5);assert.equal(receiver.status().textContent,'Saved ✓');});
test('urgent completion sync starts without waiting for the debounce timer',async()=>{const app=await setup('jason',{}, {answers:'{}',notes:{}},{mathsPage:true,liveRemote:true});await waitSync();app.localStorage.setItem('jason-maths-two-weeks-v1',completedSet2());app.events['adventure-maths-changed']({urgent:true});await waitSync();assert.equal(app.writes.length,1);assert.equal(JSON.parse(app.writes[0].data.maths).session.phase,'done');});
test('hiding a maths page immediately attempts to upload pending local work',async()=>{const app=await setup('jason',{}, {answers:'{}',notes:{}},{mathsPage:true,liveRemote:true});await waitSync();app.localStorage.setItem('jason-maths-two-weeks-v1',completedSet2());app.document.visibilityState='hidden';await app.events.visibilitychange();await waitSync();assert.equal(app.writes.length,1);});
test('a conflicting revision is fetched and retried rather than reported as saved',async()=>{const app=await setup('jason',{'jason-maths-two-weeks-v1':completedSet2()},{answers:'{}',notes:{},piano:'retain'},{mathsPage:true,conflictOnce:true,liveRemote:true});await waitSync();assert.equal(app.requests.filter(request=>request.method==='POST').length,2);assert.equal(app.writes.length,1);assert.equal(app.writes[0].data.piano,'retain');assert.equal(app.status().textContent,'Saved ✓');});
test('locked, failed and confirmed maths sync have distinct truthful statuses',async()=>{const locked=await setup('jason',{}, {},{mathsPage:true,locked:true});await waitSync();assert.equal(locked.status().textContent,'Saved here · Cloud locked');const failed=await setup('jason',{}, {},{mathsPage:true,offline:true});await waitSync();assert.equal(failed.status().textContent,'Saved here · Waiting to sync');assert.notEqual(failed.status()['data-sync-state'],'synced');});


test('Emily first-wrong evidence survives corrected progress and cloud merges',async()=>{const M=require('../emily-practice.js');const first={eventId:'wrong-first',at:'2026-11-16T10:00:00Z',activity:'worksheet-maths',questionId:'m1',answer:0,correct:false,question:{skill:'Addition',prompt:'3 + 4?',options:['6','7'],correctIndex:1}};const remote={...first,eventId:'later-correct',at:'2026-11-16T11:00:00Z',answer:1,correct:true};const app=await setup('emily',{[M.KEY]:JSON.stringify({version:1,records:{'worksheet-maths|m1':first}})},{raw:JSON.stringify({version:2,answers:{m1:{value:1,checked:true}}}),firstAttempts:JSON.stringify({version:1,records:{'worksheet-maths|m1':remote}})},{firstPractice:true});await app.window.adventureCloudSave();const saved=JSON.parse(app.writes.at(-1).data.firstAttempts);assert.equal(M.mistakes(saved).length,1);assert.equal(saved.records['worksheet-maths|m1'].answer,0);});

 test('Pony work merges across devices without losing initial answers or other activities',async()=>{const M=require('../pony-progress.js');const a={version:1,updatedAt:20,answers:{q1:1},answerAt:{q1:20},first:{q1:{answer:0,correct:false,at:'2026-11-17T10:00:00Z'}},solved:{q1:true}};const b={version:1,updatedAt:30,answers:{q2:2},answerAt:{q2:30},solved:{q2:true}};const app=await setup('emily',{[M.KEY]:JSON.stringify(a)},{pony:JSON.stringify(b),piano:'retain'},{pony:true});await app.window.adventureCloudSave();const saved=JSON.parse(app.writes.at(-1).data.pony);assert.equal(saved.answers.q1,1);assert.equal(saved.answers.q2,2);assert.equal(saved.first.q1.correct,false);assert.equal(app.writes.at(-1).data.piano,'retain')});
 test('Pages without the pony library preserve private pony progress',async()=>{const app=await setup('emily',{}, {pony:'private-pony-record'});await app.window.adventureCloudSave();assert.equal(app.writes.at(-1).data.pony,'private-pony-record')});


test('Garden progress merges across devices while retaining pony and piano records',async()=>{const M=require('../garden-progress.js');const local={version:1,updatedAt:20,answers:{'garden-1':1},first:{'garden-1':{answer:0,correct:false,at:'2026-11-21T01:00:00Z'}},solved:{'garden-1':true}};const remote={version:1,updatedAt:30,answers:{'garden-2':2},solved:{'garden-2':true},writing:'Hi Mia! Come to the garden. Bring a hat.',writingAt:30};const app=await setup('emily',{[M.KEY]:JSON.stringify(local)},{garden:JSON.stringify(remote),pony:'keep-pony',piano:'keep-piano'},{garden:true});await app.window.adventureCloudSave();const saved=app.writes.at(-1).data,garden=JSON.parse(saved.garden);assert.equal(garden.answers['garden-1'],1);assert.equal(garden.answers['garden-2'],2);assert.equal(garden.first['garden-1'].correct,false);assert.equal(garden.writing,remote.writing);assert.equal(saved.pony,'keep-pony');assert.equal(saved.piano,'keep-piano')});
test('Older pages without the garden library retain private garden progress',async()=>{const app=await setup('emily',{}, {garden:'keep-garden'});await app.window.adventureCloudSave();assert.equal(app.writes.at(-1).data.garden,'keep-garden')});


test('English automatically uploads local drafts and notes when opening or reconnecting',async()=>{const local=JSON.stringify({'1-20':{answer:'E',updatedAt:20,firstAnswer:'A',firstAnsweredAt:'2026-11-21T10:00:00Z',initialAnswerKnown:true}});const app=await setup('jason',{'jason-reading-v1':local,'jason-reading-notes-v1-1-evidence':'The clue is risky.'},{answers:'{}',notes:{},piano:'keep'},{englishPage:true,liveRemote:true});await waitSync();assert.equal(app.writes.length,1);assert.equal(JSON.parse(app.writes[0].data.answers)['1-20'].firstAnswer,'A');assert.equal(app.writes[0].data.notes['jason-reading-notes-v1-1-evidence'],'The clue is risky.');assert.equal(app.writes[0].data.piano,'keep')});
test('an older remote English draft cannot overwrite a newer answer or earliest known first choice',async()=>{const initial={answer:'A',updatedAt:10,firstAnswer:'A',firstAnsweredAt:'2026-11-21T10:00:00Z',initialAnswerKnown:true};const local={...initial,answer:'E',updatedAt:20};const app=await setup('jason',{'jason-reading-v1':JSON.stringify({'1-20':local})},{answers:JSON.stringify({'1-20':initial}),notes:{}},{englishPage:true,liveRemote:true});await waitSync();const saved=JSON.parse(app.localStorage.getItem('jason-reading-v1'))['1-20'];assert.equal(saved.answer,'E');assert.equal(saved.firstAnswer,'A');assert.equal(saved.updatedAt,20)});
test('newer remote English answers restore without losing earlier known first-choice evidence',async()=>{const initial={answer:'A',updatedAt:10,firstAnswer:'A',firstAnsweredAt:'2026-11-21T10:00:00Z',initialAnswerKnown:true},remote={...initial,answer:'E',updatedAt:20,firstAnswer:'E',firstAnsweredAt:'2026-11-21T11:00:00Z'};const app=await setup('jason',{'jason-reading-v1':JSON.stringify({'1-20':initial})},{answers:JSON.stringify({'1-20':remote}),notes:{}},{englishPage:true,liveRemote:true});await waitSync();const saved=JSON.parse(app.localStorage.getItem('jason-reading-v1'))['1-20'];assert.equal(saved.answer,'E');assert.equal(saved.firstAnswer,'A')});
test('English urgently saves when leaving the page and retains all records while cloud access is locked',async()=>{const app=await setup('jason',{}, {answers:'{}',notes:{}},{englishPage:true,liveRemote:true});await waitSync();app.localStorage.setItem('jason-reading-v1',JSON.stringify({'1-20':{answer:'A',updatedAt:20}}));app.document.visibilityState='hidden';await app.events.visibilitychange();await waitSync();assert.equal(JSON.parse(app.writes.at(-1).data.answers)['1-20'].answer,'A');const locked=await setup('jason',{'jason-reading-v1':'{"1-20":{"answer":"E"}}'},{},{englishPage:true,locked:true});await waitSync();assert.equal(locked.requests.length,0);assert.equal(JSON.parse(locked.localStorage.getItem('jason-reading-v1'))['1-20'].answer,'E')});


test('Picnic sync restores on a second device and retains Garden Club and the first wrong answer',async()=>{
 const P=require('../picnic-progress.js');
 const local={version:1,answers:{'picnic-sharing-1':0},answerAt:{'picnic-sharing-1':1},first:{'picnic-sharing-1':{answer:0,correct:false,at:'2026-11-22T00:00:00Z'}},updatedAt:1};
 const remote={version:1,answers:{'picnic-sharing-1':1},answerAt:{'picnic-sharing-1':2},solved:{'picnic-sharing-1':true},updatedAt:2};
 const data={raw:JSON.stringify({version:2,answers:{}}),garden:'keep-garden',picnic:JSON.stringify(remote)};
 const app=await setup('emily',{[P.KEY]:JSON.stringify(local)},data,{picnic:true});await app.window.adventureCloudSave();
 const merged=JSON.parse(app.writes.at(-1).data.picnic);assert.equal(merged.first['picnic-sharing-1'].correct,false);assert.equal(merged.answers['picnic-sharing-1'],1);assert.equal(app.writes.at(-1).data.garden,'keep-garden');
 const other=await setup('emily',{},app.writes.at(-1).data,{picnic:true});assert.equal(JSON.parse(other.localStorage.getItem(P.KEY)).answers['picnic-sharing-1'],1);
});

test('weekly dashboard restores all practice models and preserves other subjects on save',async()=>{
 const T=require('../thinking-progress.js'),R=require('../reading-progress.js'),W=require('../weekly-review-progress.js');
 const state=(id,set)=>({version:1,attempts:{[id]:{id,setId:set,ids:['Q1'],phase:'solve',answers:{Q1:{value:1,initial:0,at:2,initialAt:1}},flags:{},time:{Q1:5000},startedAt:1,updatedAt:2}}});
 const remote={answers:'{}',notes:{},thinking:JSON.stringify(state('t','oc1')),readingPaper1:JSON.stringify(state('r','english-1-week-1')),weeklyReview:JSON.stringify(state('w','review-maths')),piano:'unrelated retained'};
 const app=await setup('jason',{},remote,{weekly:true});
 for(const [model,id] of [[T,'t'],[R,'r'],[W,'w']])assert.equal(JSON.parse(app.localStorage.getItem(model.KEY)).attempts[id].answers.Q1.initial,0);
 await app.window.adventureCloudSave();const saved=app.writes.at(-1).data;assert.equal(saved.piano,'unrelated retained');assert.equal(JSON.parse(saved.weeklyReview).attempts.w.time.Q1,5000);assert(saved.thinking);assert(saved.readingPaper1);
});
test('trip wish-list auto sync merges independent choices and retains removals and all subjects',async()=>{
 const W=require('../trip-wishes.js'),local=JSON.stringify({version:1,wishes:{'trip-1':{wanted:false,at:20},'trip-2':{wanted:true,at:10}}}),remote={answers:'{}',notes:{},tripWishes:JSON.stringify({version:1,wishes:{'trip-1':{wanted:true,at:10},'trip-3':{wanted:true,at:12}}}),thinking:'keep thinking',readingPaper1:'keep English',weeklyReview:'keep reviews',piano:'keep piano'};
 const app=await setup('jason',{[W.KEY]:local},remote,{tripWishes:true,englishPage:true,liveRemote:true});
 const restored=W.load(app.localStorage);assert.equal(restored.wishes['trip-1'].wanted,false);assert(restored.wishes['trip-3'].wanted);
 W.set(app.localStorage,'trip-4',true,30);app.events['adventure-trip-wishes-changed']({urgent:true});await new Promise(r=>setImmediate(r));
 const saved=app.writes.at(-1).data;assert(JSON.parse(saved.tripWishes).wishes['trip-4'].wanted);assert.equal(JSON.parse(saved.tripWishes).wishes['trip-1'].wanted,false);for(const field of ['thinking','readingPaper1','weeklyReview','piano'])assert.equal(saved[field],remote[field]);assert(app.requests.every(r=>r.headers.Authorization==='Bearer '+token));
});
test('locked trip choices stay local without sending private data',async()=>{
 const W=require('../trip-wishes.js'),app=await setup('jason',{}, {},{tripWishes:true,locked:true,englishPage:true});W.set(app.localStorage,'trip-1',true,1);app.events['adventure-trip-wishes-changed']({urgent:true});await new Promise(r=>setImmediate(r));assert.equal(app.requests.length,0);assert(W.load(app.localStorage).wishes['trip-1'].wanted);
});

test('Prince adventure restores and saves privately without replacing earlier adventures',async()=>{const P=require('../prince-progress.js'),local={version:1,answers:{'prince-1':0},answerAt:{'prince-1':1},first:{'prince-1':{answer:0,correct:false,at:'2026-11-28T01:00:00Z'}},updatedAt:1},remote={version:1,answers:{'prince-1':1},answerAt:{'prince-1':2},solved:{'prince-1':true},updatedAt:2};const a=await setup('emily',{[P.KEY]:JSON.stringify(local)},{prince:JSON.stringify(remote),picnic:'previous picnic',garden:'previous garden',otherFuture:'preserve'},{prince:true});await a.window.adventureCloudSave();const saved=a.writes.at(-1).data;assert.equal(JSON.parse(saved.prince).first['prince-1'].correct,false);assert.equal(JSON.parse(saved.prince).answers['prince-1'],1);assert.equal(saved.picnic,'previous picnic');assert.equal(saved.garden,'previous garden');assert.equal(saved.otherFuture,'preserve');});

test('Little Practice private autosave preserves earlier adventures and merges draft manipulations',async()=>{const M=require('../little-practice-progress.js');const app=await setup('emily',{[M.KEY]:JSON.stringify({version:1,first:{x:{answer:1,correct:false,at:'2026-12-03T00:00:00Z'}},answers:{x:1},answerAt:{x:1},drafts:{x:{value:[8,0],at:1}},updatedAt:1})},{littlePractice:JSON.stringify({version:1,answers:{x:0},answerAt:{x:2},solved:{x:true},drafts:{x:{value:[4,4],at:2}},updatedAt:2}),prince:'old prince',picnic:'old picnic',garden:'old garden',future:'keep'},{little:true});await app.window.adventureCloudSave();const out=app.writes.at(-1).data;assert.equal(JSON.parse(out.littlePractice).first.x.correct,false);assert.equal(JSON.parse(out.littlePractice).answers.x,0);assert.deepEqual(JSON.parse(out.littlePractice).drafts.x.value,[4,4]);assert.equal(out.prince,'old prince');assert.equal(out.picnic,'old picnic');assert.equal(out.future,'keep')});
