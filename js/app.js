import {NUTRIENTS,MEALS,DEFAULT_GOALS,uid,clone,dateKey,localDate,shiftDate,fmt,validNumber,nutrition,scaleFood,sumNutrition,initialState,makeEntry,dayStatus,weeklyAverage,validateBackup} from './model.js';
import {openDB,loadState,saveState} from './db.js';
import {barcodeLookup,searchUSDA} from './search.js';
import {recognize,parseLabel} from './scanner.js';

const $=s=>document.querySelector(s);
const view=$('#view'),modal=$('#modal'),body=$('#modal-body');
const H=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const btn=(label,act,attrs='',kind='secondary')=>`<button type="button" class="${kind}" data-act="${act}" ${attrs}>${H(label)}</button>`;
const field=(label,name,value='',type='text',attrs='')=>`<label class="field">${H(label)}<input name="${name}" type="${type}" value="${H(value)}" ${attrs}></label>`;
const select=(label,name,options,value)=>`<label class="field">${H(label)}<select name="${name}">${options.map(([v,l])=>`<option value="${H(v)}" ${v===value?'selected':''}>${H(l)}</option>`).join('')}</select></label>`;
const portionUnits=food=>food.grams>0?[['g','Grams (g)'],['serving','Servings']]:[['serving','Servings']];
const mealOpts=MEALS.map(m=>[m,m]);
const unitLabel=(amount,unit)=>`${fmt(amount)} ${unit==='g'?'g':amount===1?'serving':'servings'}`;
let state,page='today',selected=dateKey(),month=new Date(),chosenMeal='Lunch',searchText='',externalResults=[],toastTimer,formHandler,formInputs,searchBusy=false;
let saving=Promise.resolve(),started=false,selectedLabelFile=null;
function toast(message){const t=$('#toast');t.textContent=message;t.hidden=false;if(modal.open){let note=$('#modal-notice');if(!note){note=document.createElement('p');note.id='modal-notice';note.className='small-note';note.setAttribute('role','status');body.prepend(note);}note.textContent=message;}clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.hidden=true,4000);}
function persist(){const snapshot=clone(state);saving=saving.catch(()=>{}).then(()=>saveState(snapshot));saving.catch(e=>toast('Save failed: '+e.message+' — export a backup.'));return saving;}
async function commit(message){try{await persist();render();if(message)toast(message);return true;}catch{return false;}}
function getDay(key=selected){return state.days[key]||null;}
function ensureDay(key=selected){return state.days[key]??=( {entries:[],plan:state.templates.map(t=>clone(t)),goals:clone(state.settings.goals),water:0,complete:false} );}
function foodById(id){return state.foods.find(f=>f.id===id);}
function totals(day=getDay()){return sumNutrition((day?.entries||[]).map(e=>e.nutrients));}
function mealTotals(items){return sumNutrition(items.filter(i=>i.amount>0).map(i=>scaleFood(foodById(i.foodId),i.amount,i.unit)));}
function displayN(result,k){return fmt(result.values[k])+(result.missing[k]?'+':'');}
function dateTitle(k){return localDate(k).toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric',year:'numeric'});}
function heading(title,sub=''){return `<div class="page-head"><div>${sub?`<p class="eyebrow">${H(sub)}</p>`:''}<h1>${H(title)}</h1></div></div>`;}
function dateBar(){return `<div class="datebar">${btn('‹','date-change','data-delta="-1" aria-label="Previous date"','icon-btn')}<input type="date" id="date-select" aria-label="Selected date" value="${selected}" max="9999-12-31">${btn('›','date-change','data-delta="1" aria-label="Next date"','icon-btn')}${btn('Today','date-today','','chip')}</div>`;}
function bar(value,goal,color){return `<div class="bar" aria-hidden="true"><i style="width:${goal?Math.min(100,value/goal*100):0}%;--c:${color}"></i></div>`;}
function closeModal(){const preview=$('#label-preview');if(preview?.dataset.url)URL.revokeObjectURL(preview.dataset.url);if(modal.open)modal.close();formHandler=null;formInputs=null;}
function open(title,html,onSubmit=null,onInput=null){const preview=$('#label-preview');if(preview?.dataset.url)URL.revokeObjectURL(preview.dataset.url);$('#modal-title').textContent=title;body.innerHTML=html;formHandler=onSubmit;formInputs=onInput;if(!modal.open)modal.showModal();modal.scrollTop=0;}
function navigate(p){if(!['today','plan','add','progress','profile'].includes(p))return;closeModal();page=p;location.hash=p;render();window.scrollTo(0,0);}
function render(){
 if(!state)return;const pages={today:renderToday,plan:renderPlan,add:renderAdd,progress:renderProgress,profile:renderProfile};
 view.innerHTML=pages[page]();
 document.querySelectorAll('.bottom button').forEach(b=>{const active=b.dataset.page===page;b.classList.toggle('active',active);active?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current');});
}
function renderToday(){
 const day=getDay(),result=totals(),g=day?.goals||state.settings.goals;
 const remain=g.calories-result.values.calories,progress=Math.min(100,result.values.calories/g.calories*100);
 const status=dayStatus(day,g);
 return heading('Today',dateTitle(selected))+dateBar()+`<section class="card hero">
 <div class="ring" style="--p:${progress}%"><div class="ring-inner"><small>ENERGY LOGGED</small><strong>${displayN(result,'calories')}</strong><small>of ${fmt(g.calories)} kcal</small><small class="accent">${result.missing.calories?'Some values unknown':remain>=0?fmt(remain)+' to target':fmt(-remain)+' above target'}</small></div></div>
 <div class="grid3">${[['protein','Protein', 'var(--red)'],['carbs','Carbs','var(--blue)'],['fat','Fat','var(--gold)']].map(([k,n,c])=>`<div class="macro"><small>${n}</small><b>${displayN(result,k)} g</b><small>${g[k]===null?'No target':'/ '+fmt(g[k])+' g'}</small>${bar(result.values[k],g[k],c)}</div>`).join('')}</div></section>
 <div class="grid3">${NUTRIENTS.slice(4).map(([k,n,u])=>`<div class="tile"><small>${n}</small><strong>${displayN(result,k)}</strong><small>${u}${g[k]!==null?' · '+fmt(g[k])+' ref.':''}</small></div>`).join('')}</div>
 ${Object.values(result.missing).some(Boolean)?'<p class="small-note">+ indicates one or more entries have unknown nutrients; totals are incomplete.</p>':''}
 <div class="section-title"><h2>Food diary</h2>${btn('Copy previous day','copy-yesterday','','chip')}</div>
 ${MEALS.map((m,i)=>{const rows=(day?.entries||[]).filter(e=>e.meal===m),r=sumNutrition(rows.map(e=>e.nutrients));return `<section class="card meal-card"><div class="row"><div class="meal-icon">${['☀','◉','☾','✦'][i]}</div><div class="grow"><h3>${m}</h3><small>${rows.length} item${rows.length===1?'':'s'} · ${displayN(r,'calories')} kcal</small></div>${btn('+ Add','add-meal','data-meal="'+m+'"','chip')}</div>${rows.map(e=>`<div class="row line-item"><div class="grow"><h3>${H(e.food.name)}</h3><small>${unitLabel(e.amount,e.unit)} · ${fmt(e.nutrients.calories)} kcal · ${fmt(e.nutrients.protein)} g protein</small></div>${btn('Edit','edit-entry','data-id="'+H(e.id)+'"','chip')}${btn('×','delete-entry','data-id="'+H(e.id)+'" aria-label="Delete '+H(e.food.name)+'"','chip')}</div>`).join('')}</section>`;}).join('')}
 <section class="card"><div class="row between"><div><h2>Daily check-in</h2><small>${status==='met'?'Calorie & protein targets reached':day?.complete?'Day reviewed':day?.entries.length?'Logging in progress':'Nothing logged'}</small></div>${btn(day?.complete?'Reopen day':'Finish day','complete-day',day?.entries.length?'':'disabled','secondary')}</div><p class="small-note">Mark your log complete to record the day in your calendar. You can edit it later.</p></section>
 <section class="card"><div class="row between"><div><h2>Water</h2><small>${fmt(day?.water||0)} mL${state.settings.waterGoal?' / '+fmt(state.settings.waterGoal)+' mL':''}</small></div>${btn('−250','water','data-delta="-250"','chip')}${btn('+250','water','data-delta="250"','chip')}</div></section>`;
}
function renderPlan(){
 const plan=getDay()?.plan||state.templates;
 return heading('Meal plan','Your portions')+dateBar()+`<div class="button-row" style="margin-bottom:12px">${btn('Add meal','add-plan-meal')}${btn('Grocery list','grocery')}${btn('Reset to templates','reset-plan')}</div>
 <p class="small-note" style="margin-bottom:12px">Adjust each weight for this date. Only “Log meal” adds food to your diary.</p>
 ${plan.map((p,i)=>{const r=mealTotals(p.items);return `<section class="card"><div class="row between"><div class="grow"><h2>${H(p.name)}</h2><small>${displayN(r,'calories')} kcal · ${displayN(r,'protein')} g protein</small></div>${btn('Save template','save-template','data-i="'+i+'"','chip')}</div>
 ${p.items.map((item,j)=>{const f=foodById(item.foodId);return `<div class="row line-item"><div class="grow"><h3>${H(f.name)}</h3><small>${fmt(scaleFood(f,item.amount,item.unit).calories)} kcal · ${item.unit==='g'?'grams':'servings'}</small></div><input class="portion" type="number" min="0" step="any" aria-label="${H(f.name)} portion" data-portion="${i},${j}" value="${item.amount}">${btn('×','remove-plan-item','data-i="'+i+'" data-j="'+j+'" aria-label="Remove ingredient"','chip')}</div>`;}).join('')}
 <div class="button-row" style="margin-top:12px">${btn('+ Ingredient','plan-ingredient','data-i="'+i+'"','secondary')}${btn('Log meal','log-plan','data-i="'+i+'"','primary')}${btn('Remove','remove-plan','data-i="'+i+'"','chip')}</div></section>`;}).join('')}
 <section class="card"><h2>Reusable meals</h2><p class="small-note">Templates retain their original amounts. Add a copy to any day.</p>${state.templates.map((p,i)=>`<div class="row line-item"><div class="grow"><h3>${H(p.name)}</h3><small>${p.items.length} ingredients</small></div>${btn('Use','use-template','data-i="'+i+'"','chip')}${btn('Delete','delete-template','data-i="'+i+'"','chip')}</div>`).join('')}</section>`;
}
function foodRow(f,mode='library',i=0){
 const attr=mode==='external'?'data-i="'+i+'"':'data-id="'+H(f.id)+'"';
 return `<div class="row line-item"><div class="grow"><h3>${H(f.name)}</h3><small>${fmt(f.nutrients.calories)} kcal · ${fmt(f.nutrients.protein)}g protein / ${H(f.serving)} · ${H(f.source)}</small></div>${mode==='external'?btn('Review','review-external',attr,'chip'):btn('Log','log-food',attr,'chip')+btn('Edit','edit-food',attr,'chip')}</div>`;
}
function renderAdd(){
 let q=searchText.trim().toLowerCase(),foods=state.foods.filter(f=>f.name.toLowerCase().includes(q)).sort((a,b)=>Number(b.favorite)-Number(a.favorite)||a.name.localeCompare(b.name));
 return heading('Add food','Food library')+`<div class="card"><div class="row between"><div><h3>Log to ${H(chosenMeal)}</h3><small>${dateTitle(selected)}</small></div><select aria-label="Meal category" id="meal-select" style="width:136px">${MEALS.map(m=>`<option ${chosenMeal===m?'selected':''}>${m}</option>`).join('')}</select></div><form class="search" id="search-form"><input id="food-search" name="query" type="search" placeholder="Search saved foods or USDA" value="${H(searchText)}" aria-label="Search food"><button class="primary">Search</button></form><div class="button-row">${btn('Search USDA','online-search',searchBusy?'disabled':'','chip')}${btn('Barcode lookup','barcode','','chip')}${btn('Scan label','scan','','chip')}${btn('Manual entry','manual','','chip')}${btn('Recipe','recipe','','chip')}</div><p class="small-note">Local search is offline. USDA and barcode lookup need internet and may be rate limited.</p></div>
 <div class="section-title"><h2>Saved foods</h2><span class="pill" id="local-count">${foods.length}</span></div><div class="card" id="local-results">${foods.length?foods.map(f=>foodRow(f)).join(''):'<p class="empty">No matches. Try online search or manual entry.</p>'}</div>
 ${externalResults.length?`<div class="section-title"><h2>Online results</h2>${btn('Clear','clear-results','','chip')}</div><div class="card">${externalResults.map((f,i)=>foodRow(f,'external',i)).join('')}</div>`:''}`;
}
function chartHTML(){
 const end=selected,keys=Array.from({length:14},(_,i)=>shiftDate(end,i-13)),points=keys.map((k,i)=>({i,y:state.weights[k]})).filter(p=>p.y>0);
 if(points.length<2)return '<p class="empty">Add at least two weigh-ins to see a trend.</p>';
 const low=Math.min(...points.map(p=>p.y))-.25,high=Math.max(...points.map(p=>p.y))+.25;
 const xy=p=>[35+p.i*19,15+(high-p.y)/(high-low)*100];
 return `<svg class="chart" viewBox="0 0 300 145" role="img" aria-label="Body weight trend for last 14 days"><g stroke="#34363e">${[15,65,115].map(y=>`<line x1="35" x2="283" y1="${y}" y2="${y}"></line>`).join('')}</g><g fill="#a4a7b1" font-size="10">${[high,(high+low)/2,low].map((n,i)=>`<text x="0" y="${19+i*50}">${n.toFixed(1)}</text>`).join('')}<text x="35" y="140">${H(keys[0].slice(5))}</text><text x="252" y="140">${H(end.slice(5))}</text></g><polyline points="${points.map(p=>xy(p).join(',')).join(' ')}" fill="none" stroke="#ff574f" stroke-width="2.5" stroke-linejoin="round"/>${points.map(p=>{const [x,y]=xy(p);return `<circle cx="${x}" cy="${y}" r="3.2" fill="#ff574f"><title>${keys[p.i]}: ${p.y} kg</title></circle>`;}).join('')}</svg>`;
}
function renderProgress(){
 const y=month.getFullYear(),m=month.getMonth(),first=(new Date(y,m,1).getDay()+6)%7,n=new Date(y,m+1,0).getDate();
 const monthKeys=Array.from({length:n},(_,i)=>dateKey(new Date(y,m,i+1,12))),finished=monthKeys.filter(k=>state.days[k]?.complete&&state.days[k].entries.length),met=finished.filter(k=>dayStatus(state.days[k],state.settings.goals)==='met');
 const d=getDay(),r=totals(),keys=Object.keys(state.weights).filter(k=>k<=selected).sort().reverse(),current=keys.length?state.weights[keys[0]]:null;
 const avg=weeklyAverage(state.weights,selected),prev=weeklyAverage(state.weights,shiftDate(selected,-7));
 return heading('Progress','History & trends')+`<section class="card"><div class="row between">${btn('‹','month','data-delta="-1" aria-label="Previous month"','icon-btn')}<h2>${month.toLocaleDateString('en-US',{month:'long',year:'numeric'})}</h2>${btn('›','month','data-delta="1" aria-label="Next month"','icon-btn')}</div>
 <div class="calendar">${['M','T','W','T','F','S','S'].map(w=>`<div class="weekday">${w}</div>`).join('')}${'<div></div>'.repeat(first)}${monthKeys.map((k,i)=>`<button class="day ${dayStatus(state.days[k],state.settings.goals)} ${k===selected?'selected':''} ${k===dateKey()?'today':''}" data-act="calendar-day" data-date="${k}" aria-label="${dateTitle(k)}">${i+1}</button>`).join('')}</div>
 <div class="legend"><span style="--dot:#205543">Targets reached</span><span style="--dot:#5c492b">In progress</span><span style="--dot:#52383a">Reviewed</span><span>No log</span></div>
 <div class="grid2" style="margin-top:14px"><div class="tile"><small>Targets reached</small><strong>${met.length}/${finished.length}</strong><small>completed days</small></div><div class="tile"><small>Consistency</small><strong>${finished.length?Math.round(met.length/finished.length*100)+'%':'—'}</strong><small>completed logs</small></div></div></section>
 <section class="card"><div class="row between"><h2>${H(dateTitle(selected))}</h2>${btn('Open diary','nav','data-page="today"','chip')}</div><p class="small-note">${d?.entries.length?displayN(r,'calories')+' kcal · '+displayN(r,'protein')+' g protein':'No food logged.'}</p><p class="small-note">Target then: ${fmt((d?.goals||state.settings.goals).calories)} kcal · ${fmt((d?.goals||state.settings.goals).protein)} g protein</p></section>
 <section class="card"><div class="row between"><div><small>Latest weight through selected date</small><h1>${current===null?'—':fmt(current)+' kg'}</h1></div>${btn('Log weight','weight','','primary')}</div>${chartHTML()}<div class="grid2"><div class="tile"><small>7-day average</small><strong>${avg===null?'—':fmt(avg)+' kg'}</strong></div><div class="tile"><small>vs. prior 7 days</small><strong>${avg===null||prev===null?'—':(avg-prev>0?'+':'')+fmt(avg-prev)+' kg'}</strong></div></div>${state.settings.targetWeight?`<p class="small-note">Your target: ${fmt(state.settings.targetWeight)} kg</p>`:''}</section>
 <section class="card"><h2>Nutrition history · 7 days</h2><p class="small-note">Only logged days contribute to the displayed totals. Unknown values are marked with +.</p>${Array.from({length:7},(_,i)=>shiftDate(selected,-i)).map(k=>{const day=getDay(k),t=totals(day);return `<div class="row line-item"><div class="grow"><h3>${H(dateTitle(k))}</h3><small>${day?.entries.length?displayN(t,'calories')+' kcal · '+displayN(t,'protein')+' g protein':'No log'}</small></div>${btn('Open','history-day','data-date="'+k+'"','chip')}</div>`;}).join('')}</section>
 <section class="card"><h2>Weigh-in history</h2>${Object.entries(state.weights).sort((a,b)=>b[0].localeCompare(a[0])).slice(0,30).map(([k,w])=>`<div class="row line-item"><div class="grow">${H(dateTitle(k))}</div><strong>${fmt(w)} kg</strong>${btn('Edit','weight','data-date="'+k+'"','chip')}${btn('×','delete-weight','data-date="'+k+'" aria-label="Delete weigh-in"','chip')}</div>`).join('')||'<p class="empty">No weigh-ins yet.</p>'}</section>`;
}
function renderProfile(){
 const s=state.settings;
 return heading('Profile','Preferences')+`<section class="card"><div class="row between"><div><small>Current mode</small><h1>${H(s.mode)}</h1><p class="muted">${fmt(s.goals.calories)} kcal · ${fmt(s.goals.protein)} g protein</p></div>${btn('Edit goals','goals','','primary')}</div></section>
 <section class="card"><h2>Data & privacy</h2><p class="small-note">Your logs stay in this browser. Export regularly, especially before clearing website data or moving devices.</p><div class="button-row" style="margin-top:14px">${btn('Export backup','export')}${btn('Restore backup','restore')}${btn('Request persistent storage','persist-storage')}</div></section>
 <section class="card"><h2>Online food search</h2><p class="small-note">Uses USDA FoodData Central with a limited public demo key by default. For frequent searches, get your free key from <a href="https://fdc.nal.usda.gov/api-key-signup" target="_blank" rel="noopener">USDA</a> and store it on this device. Do not share your key. Barcode data: Open Food Facts.</p>${btn('Set USDA key','api-key','','secondary')}</section>
 <section class="card"><h2>About SmartBulk</h2><p class="muted">V1.0 · Local-first web app. No account, ads, paid API or hardware. Food data and label scans are estimates; review serving sizes and unknown nutrients.</p><p class="small-note">Home screen: open the hosted URL in Safari, Share → Add to Home Screen. Offline diary and plans work after the app shell is cached. Online lookups and initial OCR assets need internet.</p></section>`;
}
function readNumber(data,name,optional=false){const raw=String(data.get(name)??'').trim();if(!raw&&optional)return null;if(!raw||!validNumber(Number(raw)))throw new Error('Enter a valid '+name+'.');return Number(raw);}
function getFormData(form){return new FormData(form);}
function foodForm(food=null,prefill={},label='Create food'){
 const draft=food||{id:uid(),name:'',grams:100,serving:'100 g',nutrients:nutrition([]),source:'Manual entry',favorite:false,...prefill};
 const existing=!!food;
 open(label,`<form id="dialog-form">${field('Food name','name',draft.name,'text','required maxlength="180"')}${field('Nutrition is per (e.g. 1 scoop or 100 g)','serving',draft.serving,'text','required maxlength="80"')}${field('Grams per that serving (leave blank if unknown)','grams',draft.grams??'','number','min="0.001" step="any"')}
 <p class="small-note">Enter values for the entire serving shown above. Blank means unknown, not zero.</p><div class="grid2">${NUTRIENTS.map(([k,n,u])=>field(n+' ('+u+')',k,draft.nutrients[k]??'','number','min="0" step="any"')).join('')}</div>
 <label class="field"><span><input type="checkbox" name="favorite" ${draft.favorite?'checked':''}> Favorite</span></label><p class="small-note">Source: ${H(draft.source)}. Check raw vs. cooked food and label serving size.</p>
 <div class="button-row"><button class="primary" type="submit">Save food</button>${existing?btn('Delete food','delete-food','data-id="'+H(draft.id)+'"','danger'):''}</div></form>`,async data=>{
   const name=String(data.get('name')).trim(),serving=String(data.get('serving')).trim(),grams=readNumber(data,'grams',true);
   if(!name||!serving||grams===0)throw new Error('Name and serving are required; grams must be positive or blank.');
   const nutrients=Object.fromEntries(NUTRIENTS.map(([k])=>[k,readNumber(data,k,true)]));
   if(Object.values(nutrients).every(x=>x===null))throw new Error('Enter at least one nutrient.');
   if(grams===null&&[...state.templates,...Object.values(state.days).flatMap(d=>d.plan)].some(p=>p.items.some(i=>i.foodId===draft.id&&i.unit==='g')))throw new Error('This food is used by a gram-based plan. Keep its serving weight.');
   const updated={...draft,name,serving,grams,nutrients,favorite:data.has('favorite')};
   const i=state.foods.findIndex(f=>f.id===updated.id);if(i<0)state.foods.push(updated);else state.foods[i]=updated;
   closeModal();await commit('Food saved.');if(!existing)logForm(updated);
 });
}
function logForm(food,entry=null,meal=chosenMeal){
 const unit=entry?.unit||(food.grams>0?'g':'serving'),amount=entry?.amount||(unit==='g'?food.grams:1);
 open(entry?'Edit logged food':'Log '+food.name,`<form id="dialog-form">${select('Meal','meal',mealOpts,entry?.meal||meal)}${select('Unit','unit',portionUnits(food),unit)}${field('Amount','amount',amount,'number','required min="0.001" step="any"')}<div class="tile" id="portion-preview"></div><p class="small-note">Base: ${H(food.serving)}${food.grams?' ('+fmt(food.grams)+' g)':''}. Editing uses the original nutrient snapshot.</p><button class="primary wide" type="submit">${entry?'Save changes':'Log food'}</button></form>`,async data=>{
   const a=readNumber(data,'amount');if(a<=0)throw new Error('Amount must be greater than zero.');
   const d=ensureDay(),e=makeEntry(food,a,data.get('unit'),data.get('meal'),entry?.id||uid());
   if(entry)d.entries=d.entries.map(x=>x.id===entry.id?e:x);else d.entries.push(e);
   d.complete=false;closeModal();await commit('Food logged.');navigate('today');
 },data=>{try{const n=scaleFood(food,Number(data.get('amount')),data.get('unit'));$('#portion-preview').innerHTML=`<strong>${fmt(n.calories)} kcal</strong><small>${fmt(n.protein)} g protein · ${fmt(n.carbs)} g carbs · ${fmt(n.fat)} g fat</small>`;}catch{$('#portion-preview').textContent='Enter a valid portion.';}});
 formInputs(getFormData($('#dialog-form')));
}
function planIngredient(i){
 if(!state.foods.length){toast('Create a food first.');return;}
 open('Add ingredient',`<form id="dialog-form">${select('Saved food','foodId',state.foods.map(f=>[f.id,f.name]),state.foods[0].id)}${select('Unit','unit',[['g','Grams'],['serving','Servings']],'g')}${field('Amount','amount',100,'number','required min="0" step="any"')}<button class="primary wide">Add ingredient</button></form>`,async data=>{
 const f=foodById(data.get('foodId')),amount=readNumber(data,'amount'),unit=data.get('unit');scaleFood(f,amount,unit);ensureDay().plan[i].items.push({id:uid(),foodId:f.id,amount,unit});closeModal();await commit('Ingredient added.');
 });
}
function logPlan(i){
 const p=(getDay()?.plan||state.templates)[i];if(!p.items.some(x=>x.amount>0)){toast('Enter a portion first.');return;}
 const r=mealTotals(p.items);
 open('Log '+p.name,`<form id="dialog-form"><p class="muted">${displayN(r,'calories')} kcal · ${displayN(r,'protein')} g protein. Add these portions to the selected date?</p>${select('Diary meal','meal',mealOpts,MEALS.includes(p.name)?p.name:chosenMeal)}<button class="primary wide">Confirm & log</button></form>`,async data=>{
 const d=ensureDay();for(const item of p.items.filter(i=>i.amount>0))d.entries.push(makeEntry(foodById(item.foodId),item.amount,item.unit,data.get('meal')));
 d.complete=false;closeModal();await commit('Meal logged.');navigate('today');
 });
}
function textModal(title,label,value,callback){open(title,`<form id="dialog-form">${field(label,'value',value,'text','required maxlength="100"')}<button class="primary wide">Save</button></form>`,async data=>{const v=String(data.get('value')).trim();if(!v)throw new Error('Enter a name.');await callback(v);closeModal();await commit('Saved.');});}
function grocery(){
 const p=getDay()?.plan||state.templates;
 open('Grocery list',`<form id="dialog-form">${field('Number of days to repeat this plan','days',3,'number','min="1" max="31" step="1" required')}<div id="grocery-result"></div><button class="primary wide">Download list</button></form>`,data=>{
  const text=$('#grocery-result').innerText;download('smartbulk-groceries.txt',text,'text/plain');toast('Grocery list downloaded.');
 },data=>{
  const n=Number(data.get('days'));if(!Number.isInteger(n)||n<1||n>31){$('#grocery-result').textContent='Enter 1–31 days.';return;}
  const map=new Map();for(const item of p.flatMap(p=>p.items)){const f=foodById(item.foodId),unit=item.unit==='g'||f.grams?'g':'serving',amount=item.unit==='g'?item.amount:f.grams?item.amount*f.grams:item.amount,key=f.id+'-'+unit;const old=map.get(key)||{name:f.name,amount:0,unit};old.amount+=amount*n;map.set(key,old);}
  $('#grocery-result').innerHTML=[...map.values()].map(r=>`<div class="row line-item"><span class="grow">${H(r.name)}</span><strong>${unitLabel(r.amount,r.unit)}</strong></div>`).join('')||'<p>No ingredients.</p>';
 });formInputs(getFormData($('#dialog-form')));
}
function recipeForm(){
 open('Recipe calculator',`<form id="dialog-form">${field('Recipe name','name','','text','required maxlength="180"')}${field('Final cooked batch weight (g)','batch','','number','required min="0.001" step="any"')}<p class="small-note">Add every ingredient and its measured amount, then weigh the entire cooked batch. Include cooking oil, sauces, etc. Nutrition is saved per 100 g.</p><div id="recipe-rows"></div>${btn('+ Ingredient','recipe-row','','secondary')}<button class="primary wide" style="margin-top:12px">Save recipe as food</button></form>`,async data=>{
  const name=String(data.get('name')).trim(),batch=readNumber(data,'batch');if(!name||batch<=0)throw new Error('Enter name and positive batch weight.');
  const rows=[...$('#recipe-rows').children].map(row=>{const f=foodById(row.querySelector('select').value),grams=Number(row.querySelector('input').value);if(!f||!validNumber(grams)||grams<=0)throw new Error('Ingredient grams must be positive.');return scaleFood(f,grams,'g');});
  if(!rows.length)throw new Error('Add at least one ingredient.');
  const t=sumNutrition(rows);const nutrients=Object.fromEntries(NUTRIENTS.map(([k])=>[k,t.missing[k]?null:t.values[k]*100/batch]));
  state.foods.push({id:uid(),name,grams:100,serving:'100 g',nutrients,source:'Homemade recipe',favorite:true});closeModal();await commit('Recipe saved to food library.');
 });addRecipeRow();
}
function addRecipeRow(){
 const foods=state.foods.filter(f=>f.grams>0);
 if(!foods.length){toast('Add gram-based foods first.');return;}
 $('#recipe-rows').insertAdjacentHTML('beforeend',`<div class="recipe-row"><select aria-label="Ingredient">${foods.map(f=>`<option value="${H(f.id)}">${H(f.name)}</option>`).join('')}</select><input type="number" min="0.001" step="any" value="100" required aria-label="Ingredient grams">${btn('×','recipe-remove','','icon-btn')}</div>`);
}
function scanner(){
 selectedLabelFile=null;
 open('Nutrition label scanner',`<p class="muted">Photograph a flat, well-lit Nutrition Facts label. Recognition runs locally; the first use downloads free OCR assets. Use JPEG or PNG if your phone's photo format is unsupported.</p><label class="field">Take a picture<input id="label-camera" type="file" accept="image/*" capture="environment"></label><label class="field">Or choose an existing photo<input id="label-photo" type="file" accept="image/*"></label><img id="label-preview" class="photo-preview" alt="Label preview" hidden><p id="ocr-status" class="small-note" role="status"></p><button class="primary wide" data-act="run-ocr" id="scan-button" disabled>Read label</button><label class="field">Recognized text (you can also paste or correct it)<textarea id="label-text" placeholder="Serving size 30g&#10;Calories 120&#10;Total Fat 4g"></textarea></label>${btn('Review extracted nutrition','parse-label','','secondary')}`);
}
async function runOCR(){
 const file=selectedLabelFile;if(!file)return;const status=$('#ocr-status'),target=$('#label-text'),button=$('#scan-button');
 button.disabled=true;status.textContent='Loading OCR…';
 try{const text=await recognize(file,t=>status.textContent=t);target.value=text;status.textContent='Extracted. Review the text and continue.';}catch(e){status.textContent='OCR failed: '+e.message+' You can enter the label manually.';}finally{button.disabled=false;}
}
async function onlineSearch(){
 const q=searchText.trim();if(q.length<2){toast('Enter a food name first.');return;}if(searchBusy)return;
 searchBusy=true;render();toast('Searching USDA…');
 try{externalResults=await searchUSDA(q,state.settings.usdaKey);if(!externalResults.length)toast('No results. Try a different food name.');else toast('Review serving and nutrients before saving.');}
 catch(e){toast('Search unavailable: '+e.message);}
 finally{searchBusy=false;render();}
}
function barcode(){
 open('Barcode lookup',`<form id="dialog-form"><p class="muted">Read the digits printed under the UPC/EAN barcode. If your browser supports camera barcode detection, you can also upload a barcode photo.</p>${field('Barcode digits','code','','text','inputmode="numeric" pattern="[0-9]{8,14}" required')}<label class="field">Optional photo (supported browsers)<input id="barcode-photo" type="file" accept="image/*" capture="environment"></label><button class="primary wide">Find packaged food</button></form>`,async data=>{
  const result=await barcodeLookup(String(data.get('code')).trim());externalResults=result;closeModal();navigate('add');toast('Barcode found. Review the data.');
 });
}
function goalsForm(){
 const s=state.settings;
 open('Nutrition & tracking goals',`<form id="dialog-form">${select('Mode','mode',['Bulk','Maintenance','Cut','Custom'].map(x=>[x,x]),s.mode)}<p class="small-note">These are your own targets, not a recommended diet. Calories and protein determine calendar status when a day is marked complete. Other nutrient targets are informational.</p><div class="grid2">${NUTRIENTS.map(([k,n,u])=>field(n+' ('+u+')',k,s.goals[k]??'','number','min="'+(['calories','protein'].includes(k)?'0.001':'0')+'" step="any" '+(['calories','protein'].includes(k)?'required':''))).join('')}</div>${field('Target weight (kg, optional)','targetWeight',s.targetWeight??'','number','min="0.001" step="any"')}${field('Water reference (mL, optional)','waterGoal',s.waterGoal??'','number','min="1" step="any"')}<label class="field"><span><input type="checkbox" name="applyToday"> Also update today's existing goals</span></label><button class="primary wide">Save goals</button></form>`,async data=>{
 const g=Object.fromEntries(NUTRIENTS.map(([k])=>[k,readNumber(data,k,!['calories','protein'].includes(k))]));if(g.calories<=0||g.protein<=0)throw new Error('Calories and protein must be positive.');
 const targetWeight=readNumber(data,'targetWeight',true),waterGoal=readNumber(data,'waterGoal',true);
 state.settings={...s,goals:g,mode:data.get('mode'),targetWeight,waterGoal};
 if(data.has('applyToday')&&state.days[dateKey()])state.days[dateKey()].goals=clone(g);
 closeModal();await commit('Goals saved. Previous dates kept their saved targets.');
 });
}
function weightForm(k){
 open('Log body weight',`<form id="dialog-form">${field('Date','date',k,'date','required')}${field('Weight (kg)','weight',state.weights[k]??'','number','required min="0.001" step="any"')}<button class="primary wide">Save weigh-in</button></form>`,async d=>{
 const w=readNumber(d,'weight'),key=String(d.get('date'));if(w<=0||!/^\d{4}-\d{2}-\d{2}$/.test(key))throw new Error('Enter a valid date and weight.');state.weights[key]=w;selected=key;month=localDate(key);closeModal();await commit('Weigh-in saved.');
 });
}
function download(name,content,type='application/json'){const url=URL.createObjectURL(new Blob([content],{type})),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
async function exportBackup(){const backup=clone(state);backup.settings.usdaKey='';download('smartbulk-backup-'+dateKey()+'.json',JSON.stringify(backup,null,2));toast('Backup downloaded (API key excluded).');}

async function action(b){
 if(!started)return;
 const a=b.dataset.act,i=Number(b.dataset.i),j=Number(b.dataset.j),id=b.dataset.id,delta=Number(b.dataset.delta),key=b.dataset.date;
 switch(a){
 case 'nav':navigate(b.dataset.page);break;
 case 'close':closeModal();break;
 case 'date-change':selected=shiftDate(selected,delta);month=localDate(selected);render();break;
 case 'date-today':selected=dateKey();month=localDate(selected);render();break;
 case 'add-meal':chosenMeal=b.dataset.meal;navigate('add');break;
 case 'log-food':logForm(foodById(id));break;
 case 'manual':foodForm();break;
 case 'edit-food':foodForm(foodById(id),{},'Edit saved food');break;
 case 'delete-food':
  if([...state.templates,...Object.values(state.days).flatMap(d=>d.plan)].some(p=>p.items.some(x=>x.foodId===id))){toast('Remove this food from plans and templates before deleting it.');break;}
  if(confirm('Delete saved food? Existing diary entries remain.')){state.foods=state.foods.filter(f=>f.id!==id);closeModal();await commit('Food deleted.');}break;
 case 'edit-entry':{const e=getDay()?.entries.find(e=>e.id===id);if(e)logForm(e.food,e);break;}
 case 'delete-entry':if(confirm('Remove this entry?')){const d=ensureDay();d.entries=d.entries.filter(e=>e.id!==id);d.complete=false;await commit('Entry removed.');}break;
 case 'complete-day':{const d=getDay();if(d?.entries.length){d.complete=!d.complete;await commit(d.complete?'Day reviewed.':'Day reopened.');}break;}
 case 'copy-yesterday':{const old=getDay(shiftDate(selected,-1));if(!old?.entries.length){toast('No previous-day entries.');break;}if(confirm('Append a copy of yesterday’s diary to this day?')){const d=ensureDay();d.entries.push(...old.entries.map(e=>({...clone(e),id:uid()})));d.complete=false;await commit('Previous day copied.');}break;}
 case 'water':{const d=ensureDay();d.water=Math.max(0,d.water+delta);await commit();break;}
 case 'add-plan-meal':textModal('New planned meal','Meal name','',v=>ensureDay().plan.push({id:uid(),name:v,items:[]}));break;
 case 'remove-plan':if(confirm('Remove planned meal from this day?')){ensureDay().plan.splice(i,1);await commit();}break;
 case 'plan-ingredient':planIngredient(i);break;
 case 'remove-plan-item':ensureDay().plan[i].items.splice(j,1);await commit();break;
 case 'log-plan':logPlan(i);break;
 case 'save-template':textModal('Save meal template','Template name',(getDay()?.plan||state.templates)[i].name,v=>{const p=clone((getDay()?.plan||state.templates)[i]);p.id=uid();p.name=v;state.templates.push(p);});break;
 case 'use-template':{const p=clone(state.templates[i]);p.id=uid();ensureDay().plan.push(p);await commit('Template copied to this date.');break;}
 case 'delete-template':if(confirm('Delete reusable template? Previously planned meals are kept.')){state.templates.splice(i,1);await commit();}break;
 case 'reset-plan':if(confirm('Replace this date’s plan with current templates?')){ensureDay().plan=clone(state.templates);await commit();}break;
 case 'grocery':grocery();break;
 case 'recipe':recipeForm();break;
 case 'recipe-row':addRecipeRow();break;
 case 'recipe-remove':b.closest('.recipe-row').remove();break;
 case 'scan':scanner();break;
 case 'run-ocr':await runOCR();break;
 case 'parse-label':{const raw=$('#label-text').value;if(!raw.trim()){toast('Read a photo or paste nutrition text first.');break;}const parsed=parseLabel(raw);foodForm(null,{...parsed,source:'Label OCR — user review'},'Review scanned label');break;}
 case 'barcode':barcode();break;
 case 'online-search':searchText=$('#food-search')?.value||searchText;await onlineSearch();break;
 case 'review-external':foodForm(null,externalResults[i],'Review online food');break;
 case 'clear-results':externalResults=[];render();break;
 case 'month':month=new Date(month.getFullYear(),month.getMonth()+delta,1,12);render();break;
 case 'calendar-day':selected=key;render();break;
 case 'history-day':selected=key;navigate('today');break;
 case 'weight':weightForm(key||selected);break;
 case 'delete-weight':if(confirm('Delete weigh-in?')){delete state.weights[key];await commit();}break;
 case 'goals':goalsForm();break;
 case 'api-key':open('USDA API key',`<form id="dialog-form">${field('Free personal API key (optional)','key',state.settings.usdaKey,'password','autocomplete="off" maxlength="200"')}<p class="small-note">Blank uses the limited DEMO_KEY. Your key stays in this browser and is excluded from backups.</p><button class="primary wide">Save</button></form>`,async d=>{state.settings.usdaKey=String(d.get('key')).trim();closeModal();await commit('Key saved.');});break;
 case 'export':await exportBackup();break;
 case 'restore':$('#restore-file').click();break;
 case 'persist-storage':if(navigator.storage?.persist){const yes=await navigator.storage.persist();toast(yes?'Browser granted persistent storage. Keep backups anyway.':'Browser did not grant persistent storage. Keep backups.');}else toast('Persistent storage API is not available. Keep backups.');break;
 }
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(b&&!b.disabled){action(b).catch(err=>toast(err.message));}});
modal.addEventListener('close',()=>{if(!modal.open){formHandler=null;formInputs=null;}});
document.addEventListener('submit',async e=>{
 e.preventDefault();const form=e.target;
 if(form.id==='search-form'){searchText=String(new FormData(form).get('query'));render();return;}
 if(form.id==='dialog-form'&&formHandler&&!form.dataset.busy){
  const handler=formHandler;form.dataset.busy='1';const submit=form.querySelector('button[type="submit"],button:not([type])');if(submit)submit.disabled=true;
  try{await handler(getFormData(form));}catch(err){toast(err.message);}finally{delete form.dataset.busy;if(submit)submit.disabled=false;}
 }
});
document.addEventListener('input',e=>{
 if(e.target.id==='food-search'){searchText=e.target.value;const q=searchText.trim().toLowerCase();const foods=state.foods.filter(f=>f.name.toLowerCase().includes(q)).sort((a,b)=>Number(b.favorite)-Number(a.favorite)||a.name.localeCompare(b.name));$('#local-results').innerHTML=foods.map(f=>foodRow(f)).join('')||'<p class="empty">No matches.</p>';$('#local-count').textContent=foods.length;}
 if(e.target.closest('#dialog-form')&&formInputs)formInputs(getFormData(e.target.closest('form')));
});
document.addEventListener('change',async e=>{
 const t=e.target;
 try{
 if(t.id==='date-select'&&t.value){selected=t.value;month=localDate(selected);render();}
 if(t.id==='meal-select')chosenMeal=t.value;
 if(t.dataset.portion){const [i,j]=t.dataset.portion.split(',').map(Number),amount=Number(t.value);if(t.value===''||!validNumber(amount)){render();toast('Enter a nonnegative portion.');return;}ensureDay().plan[i].items[j].amount=amount;await commit();}
 if(t.id==='restore-file'){
  const file=t.files[0];if(!file)return;if(file.size>25*1024*1024)throw new Error('Backup exceeds 25 MB.');
  const imported=validateBackup(JSON.parse(await file.text()));if(confirm('Replace all SmartBulk data in this browser with this backup? Export your current data first if needed.')){const old=state;state=imported;state.settings.usdaKey='';try{await persist();render();toast('Backup restored.');}catch(err){state=old;throw err;}}t.value='';
 }
 if(t.id==='label-photo'||t.id==='label-camera'){const file=t.files[0];selectedLabelFile=file||null;const img=$('#label-preview');if(img.dataset.url)URL.revokeObjectURL(img.dataset.url);if(file){img.src=URL.createObjectURL(file);img.dataset.url=img.src;img.hidden=false;$('#scan-button').disabled=false;}else{img.hidden=true;$('#scan-button').disabled=true;}}
 if(t.id==='barcode-photo'&&t.files[0]){if(!('BarcodeDetector' in window)){toast('This browser cannot read barcode photos. Type the digits.');return;}const bitmap=await createImageBitmap(t.files[0]);try{const result=await new BarcodeDetector().detect(bitmap);if(result[0])t.closest('form').elements.code.value=result[0].rawValue;else toast('No barcode detected; enter digits.');}finally{bitmap.close();}}
 }catch(err){toast(err.message);if(t.id==='restore-file')t.value='';}
});
window.addEventListener('hashchange',()=>{const next=location.hash.slice(1);if(next&&next!==page&&started)navigate(next);});
async function start(){
 try{await openDB();const saved=await loadState();state=saved?validateBackup(saved):initialState();if(!saved)await persist();started=true;
  const hash=location.hash.slice(1);if(['today','plan','add','progress','profile'].includes(hash))page=hash;render();
  if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(e=>console.warn('Offline cache unavailable:',e));
 }catch(e){view.textContent='SmartBulk could not open its local database: '+e.message+'. Use a normal browser window and verify site storage is enabled.';console.error(e);}
}
start();
