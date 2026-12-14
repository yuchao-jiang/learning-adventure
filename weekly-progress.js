(function(root){
'use strict';
const badges=[['🏰','Hong Kong Explorer'],['🐳','Ocean Explorer'],['🐼','Wildlife Explorer'],['🌆','City Explorer']];
const counts={maths:[9,9,8,9],english:[6,8,11,8],thinking:[8,8,7,7]};
const thinkingNames=['Clue Detectives','Puzzle Explorers','Clever Connections','Final Quest'];
// Future boosts are chosen from each week's observations before becoming playable.
const reviewSets=[[
 {id:'review-maths',title:'🧮 Graph clues & outside edges'},
 {id:'review-english',title:'📖 Connect the sentences'},
 {id:'review-thinking',title:'💡 Plan & prove'}
],[
 {id:'review-week-2-maths',title:'🧮 Make a plan'},
 {id:'review-week-2-english',title:'📖 Find the evidence'},
 {id:'review-week-2-thinking',title:'💡 Count & check'}
],[
 {id:'targeted-week-3-1',title:'🧮 Both, either and neither',count:4,href:'./jason-revisit.html?set=targeted-week-3-1'},
 {id:'targeted-week-3-3',title:'📖 What does figure mean?',count:3,href:'./jason-revisit.html?set=targeted-week-3-3'},
 {id:'targeted-week-3-4',title:'💡 Read the rule, keep the facts',count:4,href:'./jason-revisit.html?set=targeted-week-3-4'}
],null];
function status(model,storage,setId){
 try{const rows=Object.values(model.load(storage).attempts).filter(a=>a.setId===setId);
 return rows.some(a=>a.phase==='done')?'completed':rows.length?'in-progress':'ready';
 }catch{return 'ready'}
}
function mathsStatus(model,storage,week){
 try{const rows=model.records(JSON.parse(storage.getItem(model.KEY)||'{}')).filter(row=>!row.preview&&model.partForIds(row.attempt?.ids||row.summary?.ids)?.id==='maths-1-week-'+week);
 return rows.some(row=>row.attempt?.phase==='done')?'completed':rows.length?'in-progress':'ready';
 }catch{return 'ready'}
}
function summarize(weeks){
 const finished=weeks.map(items=>items.filter(item=>item.state==='completed').length);
 return {weeks,finished,total:finished.reduce((a,b)=>a+b,0),target:24,badges:finished.map(n=>n===6),earned:finished.filter(n=>n===6).length};
}
function read(storage,models){
 return summarize(Array.from({length:4},(_,index)=>{
 const w=index+1;
 const items=[
 {id:'maths-'+w,title:'🧮 Maths 1 · Week '+w,detail:counts.maths[index]+' questions · 20 minutes'+(w<=2?' + 5 to check':''),state:mathsStatus(models.maths,storage,w),href:'./jason-maths.html?part=maths-1-week-'+w},
 {id:'english-'+w,title:'📖 English 1 · Week '+w,detail:counts.english[index]+' questions · 20 minutes'+(w<=2?' + 5 to check':''),state:status(models.reading,storage,'english-1-week-'+w),href:'./jason-english.html?week='+w},
 {id:'thinking-'+w,title:'💡 '+thinkingNames[index],detail:counts.thinking[index]+' questions · 15 minutes'+(w<=2?' + 5 to check':''),state:w===1?'completed':status(models.thinking,storage,'oc'+w),credited:w===1,href:w===1?'./jason-thinking.html?view=history':'./jason-thinking.html?week='+w}
 ];
 for(let subject=0;subject<3;subject++){
 const set=reviewSets[index]?.[subject];
 items.push(set?{...set,id:'boost-'+w+'-'+subject,detail:(set.count||2)+' fresh questions · about 5–10 minutes · No timer',state:status(models.review,storage,set.id),href:set.href||'./jason-review.html?set='+set.id}:{id:'boost-'+w+'-'+subject,title:['🧮 Maths skill boost','📖 English skill boost','💡 Thinking skill boost'][subject],detail:'Chosen after reviewing your work',state:'planned'});
 }
 return items;
 }));
}
const extraSets={1:[{id:'extra-week-1-maths',title:'🧮 Make a plan',count:2},{id:'extra-week-1-english',title:'📖 Look for clues',count:2}],2:[
{"id": "extra-week-2-maths-count", "title": "🧮 Count and organise", "count": 3},{"id": "extra-week-2-maths-build", "title": "🧊 Build and fold", "count": 2},{"id": "extra-week-2-maths-cut", "title": "✂️ Cut and measure", "count": 2},{"id": "extra-week-2-english-words", "title": "📖 Words at work", "count": 4},{"id": "extra-week-2-english-clues", "title": "🔎 Meaning and clues", "count": 3},{"id": "extra-week-2-thinking-reasons", "title": "💡 Pick the strongest reason", "count": 1}
],3:[
{id:'targeted-week-3-2',title:'🧊 Faces you can touch',count:3,href:'./jason-revisit.html?set=targeted-week-3-2'},
{id:'targeted-week-3-5',title:'💡 Find a way into the code',count:2,href:'./jason-revisit.html?set=targeted-week-3-5'},
{id:'targeted-week-3-6',title:'🧮 Small maths checks',count:6,href:'./jason-revisit.html?set=targeted-week-3-6'},
{id:'targeted-week-3-7',title:'🌱 Save for another day',count:4,href:'./jason-revisit.html?set=targeted-week-3-7'}
]};
function extras(storage,models,week){return (extraSets[week]||[]).map(item=>({...item,optional:true,detail:item.count+' '+(item.count===1?'question · A few minutes':'questions · About 5–10 minutes')+' · No timer',state:status(models.review,storage,item.id),href:item.href||'./jason-review.html?set='+item.id}))}
const api={badges,read,summarize,extras};root.WeeklyProgress=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
