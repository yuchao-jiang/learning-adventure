// Cloud sync is enabled after cloud-config.js defines window.ADVENTURE_SYNC_URL.
// Local device progress remains available independently of the cloud.
(function(){
 const configuredUrl=String(window.ADVENTURE_SYNC_URL||'').replace(/[/]$/,'');
 const url=configuredUrl.startsWith('https://')?configuredUrl:'';
 const child=document.body.dataset.learner;
 const mathsPage=document.body.dataset.activity==='maths';
 const readingPage=document.body.dataset.activity==='english';
 const jasonHost=document.getElementById(mathsPage?'maths-cloud':'jason-roadmap');
 if(!['emily','jason'].includes(child))return;
 let parentSettings=null,restoreAction=null;
 if(child==='jason'&&!mathsPage){parentSettings=document.createElement('details');parentSettings.style.marginTop='12px';const summary=document.createElement('summary');summary.textContent='Parent settings';parentSettings.append(summary);document.querySelector?.('header')?.append(parentSettings)}
 if(child==='emily'){const saveButton=document.createElement('button');saveButton.type='button';saveButton.textContent='🌟 Keep My Stars Safe!';saveButton.style.cssText='margin:12px 0;padding:12px 18px;border-radius:12px;background:#d9f3e4;border:2px solid #39976e;font-weight:700';const status=document.createElement('p');status.id='emily-cloud-status';status.setAttribute('role','status');const hub=document.getElementById('hub');if(hub){hub.append(saveButton,status);saveButton.addEventListener('click',async()=>{saveButton.disabled=true;status.textContent='Saving…';const ok=await save();status.textContent=ok?'🎉 Your stars and answers are safe!':'Cloud save did not finish. Progress remains on this device.';saveButton.disabled=false})}}
 if(child==='jason'){const indicator=document.createElement('p');indicator.id='cloud-sync-status';indicator.className='muted';indicator.setAttribute('role','status');indicator.textContent=mathsPage?'Loading your work…':'☁️ Checking saved progress…';const host=mathsPage?jasonHost:(document.querySelector?.('header')||jasonHost);host?.append(indicator);if(!mathsPage){restoreAction=document.createElement('button');restoreAction.id='restore-cloud-progress';restoreAction.type='button';restoreAction.hidden=true;restoreAction.textContent='Connect saved progress';restoreAction.addEventListener('click',()=>{if(parentSettings)parentSettings.open=true;unlockAndSync()});host?.append(restoreAction)}}
 let sha=null,cloudExists=false,jasonExtras={},emilyExtras={};
 const sessionKey='adventure-cloud-session-v1',deviceKey='adventure-cloud-device-v1';
 let pending=null,unlockPromise=null,remoteMaths=null,remoteReading=null,autoQueued=false,autoPromise=null,reloadNeeded=false,autoUrgent=false;
 // Discard credentials from the earlier passphrase-based client.
 try{sessionStorage.removeItem('adventure-family-passphrase-session-v2');sessionStorage.removeItem('adventure-family-pin-session')}catch{}
 const say=t=>{if(restoreAction){const locked=/locked|unlock/i.test(t),failed=/failed|retry|Could not|not configured|unavailable/i.test(t);restoreAction.hidden=!(locked||failed);restoreAction.textContent=locked?'Connect saved progress':'Try loading again'}const indicator=document.getElementById('cloud-sync-status');if(indicator){indicator.title=t;let label=t,state='ready';if(mathsPage){if(/locked|unlock/i.test(t)){label='Saved here · Cloud locked';state='locked'}else if(/failed|retry|Could not|not configured|unavailable/i.test(t)){label='Saved here · Waiting to sync';state='pending'}else if(/Syncing|Saving/i.test(t)){label='Saving…';state='saving'}else if(/synced|saved to your private/i.test(t)){label='Saved ✓';state='synced'}else label='Saved on this device.'}indicator.textContent=label;indicator.setAttribute('data-sync-state',state)}const emily=document.getElementById('emily-cloud-status');if(emily){emily.title=t;emily.textContent=document.body.dataset.activity==='little-practice'?(/Saving|Syncing/.test(t)?'Saving…':/synced|ready across devices|answers ready/i.test(t)?'Saved ✓':'Saved on this device.'):t}};
 const endpoint=url+'?child='+encodeURIComponent(child);
 // Emily's persistence library stores versioned data; use its own storage key.
 function snapshot(){
   if(child==='emily'){
     return {...emilyExtras,...(window.LittlePracticeProgress?{littlePractice:localStorage.getItem(window.LittlePracticeProgress.KEY)||emilyExtras.littlePractice||null}:{}),...(window.PrinceProgress?{prince:localStorage.getItem(window.PrinceProgress.KEY)||emilyExtras.prince||null}:{}),...(window.PicnicProgress?{picnic:localStorage.getItem(window.PicnicProgress.KEY)||emilyExtras.picnic||null}:{}),...(window.GardenProgress?{garden:localStorage.getItem(window.GardenProgress.KEY)||emilyExtras.garden||null}:{}),...(window.PonyProgress?{pony:localStorage.getItem(window.PonyProgress.KEY)||emilyExtras.pony||null}:{}),storageKey:'emily-adventure-v2',raw:localStorage.getItem('emily-adventure-v2'),shop:localStorage.getItem('emily-shop-v4'),cupcake:localStorage.getItem('emily-cupcake-trial-v1'),parcel:localStorage.getItem('emily-parcel-v1'),rainbow:localStorage.getItem('emily-rainbow-v1'),...(window.EmilyPractice?{firstAttempts:localStorage.getItem(window.EmilyPractice.KEY)||emilyExtras.firstAttempts||null,nextChallenge:localStorage.getItem(window.EmilyPractice.CHALLENGE_KEY)||emilyExtras.nextChallenge||null}:{})};
   }
   const notes={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k.startsWith('jason-reading-notes-v1-'))notes[k]=localStorage.getItem(k)}
   const extra={};for(const [field,model] of [['thinking',window.ThinkingProgress],['readingPaper1',window.ReadingProgress],['weeklyReview',window.WeeklyReviewProgress],['tripWishes',window.TripWishes]])if(model&&localStorage.getItem(model.KEY)!==null)extra[field]=localStorage.getItem(model.KEY);
   return {...jasonExtras,...extra,answers:localStorage.getItem('jason-reading-v1')||'{}',notes,...(localStorage.getItem(AdventureMaths.KEY)!==null?{maths:localStorage.getItem(AdventureMaths.KEY)}:{})};
 }
 function mergeEmilyPractice(data){
   if(typeof data.littlePractice==='string')window.LittlePracticeProgress?.restore(localStorage,data.littlePractice);
   if(typeof data.prince==='string')window.PrinceProgress?.restore(localStorage,data.prince);
   if(typeof data.picnic==='string')window.PicnicProgress?.restore(localStorage,data.picnic);
   if(typeof data.garden==='string')window.GardenProgress?.restore(localStorage,data.garden);
   if(typeof data.pony==='string')window.PonyProgress?.restore(localStorage,data.pony);
   const model=window.EmilyPractice;if(!model)return;
   if(typeof data.firstAttempts==='string'){const merged=model.merge(model.load(localStorage),JSON.parse(data.firstAttempts));localStorage.setItem(model.KEY,JSON.stringify(merged))}
   if(typeof data.nextChallenge==='string'){const local=JSON.parse(localStorage.getItem(model.CHALLENGE_KEY)||'null'),remote=JSON.parse(data.nextChallenge);localStorage.setItem(model.CHALLENGE_KEY,JSON.stringify(model.mergeChallenge(local,remote)))}
   window.dispatchEvent(new Event('emily-practice-restored'));
 }
 function mergeRainbow(raw){
   if(typeof raw!=='string')return false;
   let remote,local;try{remote=JSON.parse(raw);local=JSON.parse(localStorage.getItem('emily-rainbow-v1')||'{}')}catch{return false}
   if(!remote||!Array.isArray(remote.solved))return false;
   let merged;
   if(remote.attemptId&&local.attemptId&&remote.attemptId!==local.attemptId)merged=(remote.updatedAt||0)>(local.updatedAt||0)?remote:local;
   else{const solved=Array.from({length:6},(_,i)=>!!(remote.solved[i]||local.solved?.[i]));let step=0;while(step<6&&solved[step])step++;merged={...remote,...local,solved,step,hints:Array.from({length:6},(_,i)=>!!(remote.hints?.[i]||local.hints?.[i])),updatedAt:Math.max(remote.updatedAt||0,local.updatedAt||0)}}
   const value=JSON.stringify(merged),changed=value!==JSON.stringify(local);if(changed)localStorage.setItem('emily-rainbow-v1',value);return changed;
 }
 function mergeCupcake(remoteRaw){
   if(typeof remoteRaw!=='string')return false;
   let remote,local;try{remote=JSON.parse(remoteRaw);local=JSON.parse(localStorage.getItem('emily-cupcake-trial-v1')||'{}')}catch{return false}
   if(!remote||!Array.isArray(remote.solved))return false;
   const solved=Array.from({length:5},(_,i)=>Boolean(remote.solved[i]||local.solved?.[i]));
   const hints=Array.from({length:5},(_,i)=>Boolean(remote.hints?.[i]||local.hints?.[i]));
   let step=0;while(step<5&&solved[step])step++;
   const merged={step,solved,hints};
   const previous=JSON.stringify({step:local.step||0,solved:local.solved||[],hints:local.hints||[]});
   const changed=previous!==JSON.stringify(merged);
   localStorage.setItem('emily-cupcake-trial-v1',JSON.stringify(merged));
   return changed;
 }
 function mergeParcel(remoteRaw){
   if(typeof remoteRaw!=='string')return false;
   let remote,local;
   try{remote=JSON.parse(remoteRaw);local=JSON.parse(localStorage.getItem('emily-parcel-v1')||'{}')}catch{return false}
   if(!remote||!Array.isArray(remote.solved))return false;
   const solved=Array.from({length:8},(_,i)=>Boolean(remote.solved[i]||local.solved?.[i]));
   const hints=Array.from({length:8},(_,i)=>Boolean(remote.hints?.[i]||local.hints?.[i]));
   let step=0;while(step<8&&solved[step])step++;
   const merged=JSON.stringify({step,solved,hints});
   const changed=merged!==localStorage.getItem('emily-parcel-v1');
   if(changed)localStorage.setItem('emily-parcel-v1',merged);
   return changed;
 }
 function clearSession(){
   try{sessionStorage.removeItem(sessionKey)}catch{}
   try{localStorage.removeItem(deviceKey)}catch{}
 }
 function storedSession(){
   for(const [storage,key] of [[sessionStorage,sessionKey],[localStorage,deviceKey]]){
     try{
       const value=JSON.parse(storage.getItem(key)||'null');
       if(value&&/^[a-f0-9]{64}$/.test(value.token)&&value.endpoint===url&&Number.isFinite(value.expiresAt)&&value.expiresAt>Date.now())return value;
       if(value)storage.removeItem(key);
     }catch{try{storage.removeItem(key)}catch{}}
   }
   return null;
 }
 async function api(address,method,credential,data){
   const headers=credential.passphrase!==undefined?{'X-Family-Pin':credential.passphrase}:{Authorization:'Bearer '+credential.token};
   const response=await fetch(address,{method,cache:'no-store',headers:{...headers,...(data!==undefined?{'Content-Type':'application/json'}:{})},...(data!==undefined?{body:JSON.stringify(data)}:{})});
   const body=await response.json();
   if(body.storage!=='private-d1-v1')throw Error('This endpoint does not support private storage. Ask a parent to finish setup.');
   if(!response.ok){if(response.status===401&&credential.token)clearSession();const error=Error(body.error||'Cloud connection failed');error.status=response.status;throw error}
   return body;
 }
 function request(method,session,data){
   return api(endpoint,method,session,method==='POST'?{version:1,child,sha,data}:undefined);
 }
 function parentConsent(rememberOption=true){
   return new Promise(resolve=>{
     const dialog=document.createElement('dialog');
     dialog.setAttribute('aria-label','Parent cloud access');
     dialog.style.cssText='max-width:420px;width:calc(100% - 32px);border:2px solid #39976e;border-radius:16px;padding:22px';
     dialog.innerHTML='<form method="dialog"><h2>🔐 Parent cloud access</h2><label>Family passphrase<input name="passphrase" type="password" autocomplete="current-password" required style="display:block;box-sizing:border-box;width:100%;padding:10px;margin:8px 0 16px"></label>'+(rememberOption?'<label style="display:flex;gap:8px;align-items:center"><input name="remember" type="checkbox">Remember this trusted device for 30 days</label><p>Use this only on a family device. Anyone using this browser can access cloud progress while it is remembered.</p>':'<p>This will forget every trusted device. Local work will stay on each device.</p>')+'<div style="display:flex;gap:10px;margin-top:18px"><button value="cancel" formnovalidate>Cancel</button><button value="unlock">'+(rememberOption?'Unlock':'Forget all devices')+'</button></div></form>';
     dialog.addEventListener('close',()=>{
       const input=dialog.querySelector('[name="passphrase"]');
       const result=dialog.returnValue==='unlock'?{passphrase:input.value,remember:!!dialog.querySelector('[name="remember"]')?.checked}:null;
       input.value='';dialog.remove();resolve(result);
     },{once:true});
     document.body.append(dialog);dialog.showModal();
   });
 }
 async function getSession(interactive){
   const stored=storedSession();
   if(stored)return stored;
   if(!interactive)return null;
   if(!unlockPromise)unlockPromise=(async()=>{
     const consent=await parentConsent();
     if(!consent)return null;
     try{
       const result=await api(url+'/session','POST',{passphrase:consent.passphrase},{remember:consent.remember});
       if(!/^[a-f0-9]{64}$/.test(result.token)||!Number.isFinite(result.expiresAt)||result.expiresAt<=Date.now())throw Error('Invalid cloud session');
       const session={token:result.token,expiresAt:result.expiresAt,endpoint:url};
       clearSession();
       (consent.remember?localStorage:sessionStorage).setItem(consent.remember?deviceKey:sessionKey,JSON.stringify(session));
       return session;
     }finally{consent.passphrase=''}
   })().finally(()=>{unlockPromise=null});
   return unlockPromise;
 }
 function readingFingerprint(data){const stable=value=>JSON.stringify(value,(_,item)=>item&&typeof item==='object'&&!Array.isArray(item)?Object.fromEntries(Object.keys(item).sort().map(k=>[k,item[k]])):item);return stable({answers:JSON.parse(data.answers||'{}'),notes:data.notes||{},thinking:data.thinking||null,readingPaper1:data.readingPaper1||null,weeklyReview:data.weeklyReview||null,tripWishes:data.tripWishes||null})}
 function mergeReadingEntry(local,remote,locked){const entries=[local,remote].filter(v=>v&&typeof v==='object');const chosen=locked||(!local?remote:!remote?local:(local.updatedAt||0)>(remote.updatedAt||0)?local:remote);if(!chosen)return chosen;if(!entries.some(v=>'initialAnswerKnown' in v))return chosen;const out={...chosen};const unknown=entries.some(v=>v.initialAnswerKnown===false||('answer' in v&&v.initialAnswerKnown===undefined));if(unknown){out.initialAnswerKnown=false;delete out.firstAnswer;delete out.firstAnsweredAt}else{out.initialAnswerKnown=true;const first=entries.filter(v=>v.firstAnswer&&v.firstAnsweredAt).sort((a,b)=>a.firstAnsweredAt.localeCompare(b.firstAnsweredAt))[0];if(first){out.firstAnswer=first.firstAnswer;out.firstAnsweredAt=first.firstAnsweredAt}}return out}
 function mergeJason(cloudData){
   if(!cloudData||(cloudData.answers!=null&&typeof cloudData.answers!=='string'))throw Error('Invalid cloud answers');
   let remote={},local={};
   try{remote=JSON.parse(cloudData.answers||'{}');local=JSON.parse(localStorage.getItem('jason-reading-v1')||'{}')}catch{throw Error('Invalid saved answers')}
   jasonExtras={...cloudData};
   // Cloud-submitted work is authoritative; never unlock or overwrite a submitted set.
   const merged={...local,...remote};
   const submitted={...(local._submitted||{}),...(remote._submitted||{})};
   merged._submitted=submitted;
   for(const set of [1,2]){
     const source=remote._submitted?.[set]?remote:local._submitted?.[set]?local:null;
     if(source){
       for(const [id,value] of Object.entries(source))if(id.startsWith(set+'-'))merged[id]=value;
     }
   }
   const history={};for(const set of [1,2]){
     const events=[...(remote._history?.[set]||[]),...(local._history?.[set]||[])];
     const unique=new Map();for(const e of events)unique.set(e.id||((e.type||'')+'|'+(e.at||'')),e);
     history[set]=[...unique.values()].sort((a,b)=>String(a.at).localeCompare(String(b.at)));
   }
   merged._history=history;
   for(const id of new Set([...Object.keys(local),...Object.keys(remote)])){const match=id.match(/^([12])-\d+$/);if(!match)continue;const set=match[1],locked=remote._submitted?.[set]?remote[id]:local._submitted?.[set]?local[id]:null;merged[id]=mergeReadingEntry(local[id],remote[id],locked)}
   const raw=JSON.stringify(merged);
   let changed=JSON.stringify(local)!==raw;
   localStorage.setItem('jason-reading-v1',raw);
   for(const [k,v] of Object.entries(cloudData.notes||{})){
     if(k.startsWith('jason-reading-notes-v1-')&&typeof v==='string'&&!localStorage.getItem(k)){localStorage.setItem(k,v);changed=true}
   }
   if(cloudData.maths!=null){
     if(typeof cloudData.maths!=='string')throw Error('Invalid cloud maths progress');
     const old=localStorage.getItem(AdventureMaths.KEY);
     const mergedMaths=AdventureMaths.merge(JSON.parse(old||'{}'),JSON.parse(cloudData.maths));
     const rawMaths=AdventureMaths.stable(mergedMaths);
     if(AdventureMaths.stable(JSON.parse(old||'{}'))!==rawMaths){
       localStorage.setItem(AdventureMaths.KEY,rawMaths);changed=true;
       if(typeof window.adventureMathsRestore==='function')window.adventureMathsRestore();
     }
   }
   for(const [field,model,event] of [['thinking',window.ThinkingProgress,'thinking-restored'],['readingPaper1',window.ReadingProgress,'reading-restored'],['weeklyReview',window.WeeklyReviewProgress,'weekly-review-restored'],['tripWishes',window.TripWishes,'trip-wishes-restored']]){
     if(!model||cloudData[field]==null)continue;
     if(typeof cloudData[field]!=='string')throw Error('Invalid cloud practice progress');
     const before=localStorage.getItem(model.KEY),raw=JSON.stringify(model.merge(JSON.parse(before||'{}'),JSON.parse(cloudData[field])));
     if(before!==raw){localStorage.setItem(model.KEY,raw);changed=true;window.dispatchEvent(new Event(event))}
   }
   return changed;
 }
 function mergeEmily(remoteRaw){
   const key='emily-adventure-v2',localRaw=localStorage.getItem(key);
   const remote=JSON.parse(remoteRaw),local=JSON.parse(localRaw||'{"version":2,"answers":{}}');
   if(!remote||remote.version!==2||!remote.answers||typeof remote.answers!=='object')throw Error('Invalid cloud answers');
   const answers={...remote.answers,...(local.answers||{})};
   // A completed answer must never be replaced by an unfinished answer.
   for(const [id,entry] of Object.entries(remote.answers)){
     const own=(local.answers||{})[id];
     if((entry?.updatedAt||0)||(own?.updatedAt||0)){if((entry?.updatedAt||0)>(own?.updatedAt||0))answers[id]=entry}
     else if(entry&&entry.checked===true&&!own?.checked)answers[id]=entry;
   }
   const merged={version:2,tab:local.tab||remote.tab||'english',answers};
   const raw=JSON.stringify(merged);
   if(localRaw&&localRaw!==raw)localStorage.setItem('emily-before-cloud-restore',localRaw);
   localStorage.setItem(key,raw);
   return {changed:raw!==localRaw,completed:Object.values(answers).filter(v=>v?.checked===true).length};
 }
 async function load(interactive=false,deferReload=false){
   if(!url){say('Cloud connection is not configured.');return false}
   try{
     const session=await getSession(interactive);
     if(!session){say('Cloud progress is locked. Ask a parent to unlock it. Local work is available.');return false}
     window.AdventureHistory?.sync();
     const result=await request('GET',session);sha=result.sha||null;cloudExists=!!result.exists;
     if(child==='jason')remoteReading=readingFingerprint(result.exists?result.data.data:{});
     if(child==='jason')remoteMaths=result.exists&&typeof result.data?.data?.maths==='string'?AdventureMaths.stable(AdventureMaths.normalize(JSON.parse(result.data.data.maths))):null;
     if(!result.exists){say('No cloud save yet.');return true}
     if(child==='jason'){
       const changed=mergeJason(result.data.data);
       say('🌈 Cloud progress synced.');
       if(changed&&!mathsPage){if(deferReload)reloadNeeded=true;else location.reload()}
       return true;
     }
     const remoteData=result.data.data;
     emilyExtras={...remoteData};
     mergeEmilyPractice(remoteData);
     const cupcakeChanged=mergeCupcake(remoteData.cupcake);
     const parcelChanged=mergeParcel(remoteData.parcel);
     const rainbowChanged=mergeRainbow(remoteData.rainbow);
     const merged=typeof remoteData.raw==='string'?mergeEmily(remoteData.raw):{changed:false,completed:0};
     if(typeof remoteData.shop==='string'){
       try{const remoteShop=JSON.parse(remoteData.shop),localShop=JSON.parse(localStorage.getItem('emily-shop-v4')||'{}');localStorage.setItem('emily-shop-v4',JSON.stringify({...remoteShop,...localShop}))}catch(e){}
     }
     say('🌈 '+merged.completed+' completed answers ready across devices!');
     if(rainbowChanged&&typeof window.adventureRainbowRestore==='function')window.adventureRainbowRestore();
     if(merged.changed||cupcakeChanged||parcelChanged)location.reload();
   }catch(e){say('Cloud load failed: '+e.message);if(child==='jason')window.adventureSyncError=e.message;return false}
 }
 let initialLoad;
 async function save(interactive=true){
   if(initialLoad)await initialLoad;
   if(!url){say('Cloud saving needs a one-time family setup. Your work is still saved on this device.');return false}
   try{
     const session=await getSession(interactive);
     if(!session)return false;
     for(let attempt=0;attempt<3;attempt++){
     // Refresh remote state before writing so a second device cannot silently replace it.
     const latest=await request('GET',session);sha=latest.sha||null;cloudExists=!!latest.exists;
     if(cloudExists&&child==='jason')mergeJason(latest.data.data);
     if(cloudExists&&child==='emily'){emilyExtras={...latest.data.data};mergeEmilyPractice(latest.data.data)}
     if(cloudExists&&child==='emily'&&typeof latest.data.data.raw==='string')mergeEmily(latest.data.data.raw);
     if(cloudExists&&child==='emily'&&typeof latest.data.data.shop==='string'){
       try{const remote=JSON.parse(latest.data.data.shop),own=JSON.parse(localStorage.getItem('emily-shop-v4')||'{}');localStorage.setItem('emily-shop-v4',JSON.stringify({...remote,...own}))}catch(e){}
     }
     if(cloudExists&&child==='emily'&&typeof latest.data.data.cupcake==='string')mergeCupcake(latest.data.data.cupcake);
     if(cloudExists&&child==='emily'){mergeParcel(latest.data.data.parcel);mergeRainbow(latest.data.data.rainbow)}
     try{const result=await request('POST',session,snapshot());sha=result.sha;cloudExists=true;window.AdventureHistory?.sync();window.adventureSyncError=null;say(autoQueued?'Saved on this device. Syncing…':'🌟 Progress saved to your private family storage.');return true}catch(error){if(error.status!==409||attempt===2)throw error}
     }
   }catch(e){window.adventureSyncError=e.message;say((mathsPage?'Saved on this device. Cloud save failed: ':'Could not save: ')+e.message);return false}
 }
 if(child==='emily'){
   window.addEventListener('adventure-progress-changed',()=>{
     if(!storedSession())return;
     clearTimeout(pending);
     pending=setTimeout(()=>{if(storedSession())save(false).catch(()=>{});},1200);
   });
 }
 window.adventureCloudSave=save;
 async function unlockAndSync(){if(!url){say('Cloud connection is not configured.');return false}try{const session=await getSession(true);return session?await autoSync():false}catch(e){window.adventureSyncError=e.message;say('Cloud load failed: '+e.message);return false}}
 window.adventureCloudLoad=()=>child==='jason'?(mathsPage?autoSync():unlockAndSync()):load(true);
 window.adventureCloudLock=async()=>{
   const session=storedSession();clearSession();clearTimeout(pending);if(mathsPage){unlock.hidden=false;lock.hidden=true}
   try{if(session)await api(url+'/session','DELETE',session);say('Cloud locked. This device is forgotten. Local work remains here.')}
   catch{say('This browser is locked, but server revocation did not finish. Ask a parent to retry Forget all trusted devices.')}
 };
 window.adventureCloudForgetAll=async()=>{
   if(!url)return;
   const consent=await parentConsent(false);if(!consent)return;
   try{await api(url+'/sessions','DELETE',{passphrase:consent.passphrase});clearSession();clearTimeout(pending);if(mathsPage){unlock.hidden=false;lock.hidden=true}say('All trusted devices are forgotten. Local work remains on each device.')}
   catch(e){say('Could not forget devices: '+e.message)}finally{consent.passphrase=''}
 };
 const controls=document.createElement('div');controls.className='actions';
 const unlock=document.createElement('button');unlock.type='button';unlock.textContent='🔐 Unlock private cloud progress';unlock.addEventListener('click',()=>child==='jason'?unlockAndSync():load(true));
 const lock=document.createElement('button');lock.type='button';lock.textContent='Lock cloud';lock.addEventListener('click',window.adventureCloudLock);
 const forgetAll=document.createElement('button');forgetAll.type='button';forgetAll.textContent='Forget all trusted devices';forgetAll.addEventListener('click',window.adventureCloudForgetAll);
 controls.append(unlock,lock,forgetAll);
 if(!mathsPage)(child==='emily'?document.getElementById('hub'):(parentSettings||jasonHost))?.append(controls);
 function autoSync(){
   if(autoPromise)return autoPromise
   autoPromise=runAutoSync().finally(()=>{autoPromise=null});return autoPromise;
 }
 async function runAutoSync(){
   await initialLoad;
   const unlocked=!!storedSession();unlock.hidden=unlocked;lock.hidden=!unlocked;
   if(!url||!unlocked){say(!url?'Saved on this device. Cloud connection is not configured.':'Saved on this device. Cloud is locked. Unlock private progress on Jason’s roadmap.');return false}
   autoQueued=false;autoUrgent=false;let succeeded=false;
   try{
     if(!await load(false,true))return false;
     const raw=localStorage.getItem(AdventureMaths.KEY);
     const local=raw===null?null:AdventureMaths.stable(AdventureMaths.normalize(JSON.parse(raw)));
     if((local!==null&&local!==remoteMaths)||(readingPage&&readingFingerprint(snapshot())!==remoteReading)){say('Saved on this device. Syncing…');succeeded=await save(false)}
     else{succeeded=true;say('✓ All progress synced automatically.')}
     return succeeded;
   }catch(e){window.adventureSyncError=e.message;say('Saved on this device. Sync will retry: '+e.message);return false}
   finally{unlock.hidden=!!storedSession();lock.hidden=!storedSession();if(autoQueued){say(storedSession()?'Saved on this device. Syncing…':'Saved on this device. Cloud is locked.');clearTimeout(pending);pending=setTimeout(autoSync,autoUrgent?0:1200);autoUrgent=false}else if(succeeded&&reloadNeeded){reloadNeeded=false;location.reload()}}
 }
 initialLoad=child==='jason'?Promise.resolve():load();
 if(child==='jason'){
   const queueAutoSync=event=>{
     autoQueued=true;autoUrgent=autoUrgent||!!event?.urgent;say(storedSession()?'Saved on this device. Syncing…':'Saved on this device. Cloud is locked.');
     clearTimeout(pending);if(event?.urgent)autoSync();else pending=setTimeout(autoSync,1200);
   };
   window.addEventListener('adventure-maths-changed',queueAutoSync);
   window.addEventListener('adventure-reading-changed',queueAutoSync);
   window.addEventListener('adventure-trip-wishes-changed',queueAutoSync);
   for(const event of ['focus','online','pageshow'])window.addEventListener(event,autoSync);
   document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'||mathsPage||readingPage){if((mathsPage||readingPage)&&document.visibilityState==='hidden'){autoQueued=true;autoUrgent=true}autoSync()}});
   setInterval(()=>{if(document.visibilityState!=='hidden')autoSync()},30000);
   autoSync();
 }

})();






