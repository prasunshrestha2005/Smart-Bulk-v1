// Data and pure calculations: no DOM or network calls.
export const NUTRIENTS = [
  ['calories','Calories','kcal'],['protein','Protein','g'],['carbs','Carbs','g'],
  ['fat','Fat','g'],['sodium','Sodium','mg'],['sugar','Total sugar','g'],['fiber','Fiber','g']
];
export const MEALS = ['Breakfast','Lunch','Dinner','Snacks'];
export const DEFAULT_GOALS = {calories:3000,protein:140,carbs:400,fat:93,sodium:2300,sugar:null,fiber:30};
export const uid = () => crypto.randomUUID();
export const clone = x => JSON.parse(JSON.stringify(x));
export function dateKey(d = new Date()) {
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}
export function localDate(key) { const [y,m,d]=key.split('-').map(Number); return new Date(y,m-1,d,12); }
export function shiftDate(key,n) { const d=localDate(key); d.setDate(d.getDate()+n); return dateKey(d); }
export const fmt = n => n == null ? '—' : Number(n.toFixed(1)).toLocaleString('en-US');
export const validNumber = n => typeof n==='number' && Number.isFinite(n) && n>=0;
export const nutrition = values => Object.fromEntries(NUTRIENTS.map(([k],i)=>[k,values[i]??null]));
export function scaleFood(food,amount,unit='g') {
  const multiplier=unit==='serving'?amount:(food.grams>0?amount/food.grams:NaN);
  if(!validNumber(multiplier)) throw new Error('Enter a serving weight before using grams.');
  return Object.fromEntries(NUTRIENTS.map(([k])=>[k,validNumber(food.nutrients[k])?food.nutrients[k]*multiplier:null]));
}
export function sumNutrition(rows) {
  const values={},missing={};
  for(const [k] of NUTRIENTS){values[k]=0;missing[k]=0;for(const row of rows){if(validNumber(row[k]))values[k]+=row[k];else missing[k]++;}}
  return {values,missing};
}
export const planMeal = (name,items) => ({id:uid(),name,items:items.map(([foodId,amount])=>({id:uid(),foodId,amount,unit:'g'}))});
export function initialState(){
  const f=(id,name,vals)=>({id,name,grams:100,serving:'100 g',nutrients:nutrition(vals),source:'Starter estimate',favorite:true});
  const foods=[
    f('rice','Cooked white rice',[130,2.7,28.2,.3,1,.1,.4]),
    f('chicken','Cooked chicken breast',[165,31,0,3.6,74,0,0]),
    f('lentils','Lentil soup',[80,5,12,1.5,200,1.5,4]),
    f('egg','Boiled egg',[155,12.6,1.1,10.6,124,1.1,0]),
    f('bread','White bread',[266,8.9,49,3.3,490,5.7,2.7]),
    f('pb','Peanut butter',[588,25,20,50,400,9,6]),
    f('broccoli','Cooked broccoli',[35,2.4,7.2,.4,41,1.4,3.3]),
    f('banana','Banana',[89,1.1,22.8,.3,1,12.2,2.6]),
    f('oats','Dry rolled oats',[379,13.2,67.7,6.5,6,1,10.1]),
    f('milk','Whole milk',[61,3.2,4.8,3.3,43,5,0])
  ];
  const templates=[
    planMeal('Breakfast',[['egg',100],['bread',60],['pb',32],['banana',120]]),
    planMeal('Lunch',[['rice',420],['chicken',150],['lentils',250]]),
    planMeal('Dinner',[['rice',300],['chicken',200],['lentils',150],['broccoli',100]]),
    planMeal('Snacks',[['banana',120],['pb',32]])
  ];
  return {version:1,foods,templates,days:{},weights:{},settings:{goals:clone(DEFAULT_GOALS),targetWeight:null,waterGoal:null,mode:'Bulk',usdaKey:''}};
}
export function makeEntry(food,amount,unit,meal,id=uid()){
  return {id,food:clone(food),amount,unit,meal,nutrients:scaleFood(food,amount,unit)};
}
export function dayStatus(day,goals){
  if(!day?.entries?.length)return 'empty';
  if(!day.complete)return 'partial';
  const {values,missing}=sumNutrition(day.entries.map(e=>e.nutrients));
  const g=day.goals||goals;
  // Only calories and protein determine this calendar; unknown values prevent a false success.
  return !missing.calories&&!missing.protein&&values.calories>=g.calories&&values.protein>=g.protein?'met':'review';
}
export function weeklyAverage(weights,end){
  const numbers=Array.from({length:7},(_,i)=>weights[shiftDate(end,-i)]).filter(x=>validNumber(x)&&x>0);
  return numbers.length?numbers.reduce((a,b)=>a+b,0)/numbers.length:null;
}
export function validateBackup(s){
  const fail=()=>{throw new Error('Invalid SmartBulk backup or unsupported version. Nothing was changed.');};
  const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
  const string=x=>typeof x==='string'&&x.length>0&&x.length<=500;
  const date=x=>/^\d{4}-\d{2}-\d{2}$/.test(x)&&dateKey(localDate(x))===x;
  const nut=x=>obj(x)&&NUTRIENTS.every(([k])=>x[k]===null||validNumber(x[k]));
  const food=x=>obj(x)&&string(x.id)&&string(x.name)&&typeof x.serving==='string'&&typeof x.source==='string'&&(x.grams===null||(validNumber(x.grams)&&x.grams>0))&&nut(x.nutrients);
  const goals=x=>nut(x)&&validNumber(x.calories)&&x.calories>0&&validNumber(x.protein)&&x.protein>0;
  const portion=x=>obj(x)&&validNumber(x.amount)&&['g','serving'].includes(x.unit);
  if(!obj(s)||s.version!==1||!Array.isArray(s.foods)||!s.foods.every(food)||new Set(s.foods.map(f=>f.id)).size!==s.foods.length||!Array.isArray(s.templates)||!obj(s.days)||!obj(s.weights)||!obj(s.settings)||!goals(s.settings.goals))fail();
  const ids=new Set(s.foods.map(f=>f.id));
  const plan=x=>obj(x)&&string(x.id)&&string(x.name)&&Array.isArray(x.items)&&x.items.every(i=>portion(i)&&string(i.id)&&ids.has(i.foodId)&&(i.unit!=='g'||s.foods.find(f=>f.id===i.foodId).grams>0));
  if(!s.templates.every(plan))fail();
  for(const [k,d] of Object.entries(s.days)){
    if(!date(k)||!obj(d)||!goals(d.goals)||typeof d.complete!=='boolean'||!validNumber(d.water)||!Array.isArray(d.plan)||!d.plan.every(plan)||!Array.isArray(d.entries)||!d.entries.every(e=>portion(e)&&e.amount>0&&string(e.id)&&MEALS.includes(e.meal)&&food(e.food)&&nut(e.nutrients)&&(e.unit!=='g'||e.food.grams>0)))fail();
  }
  for(const [k,v] of Object.entries(s.weights))if(!date(k)||!validNumber(v)||v<=0)fail();
  if(!['Bulk','Maintenance','Cut','Custom'].includes(s.settings.mode)||!(s.settings.targetWeight===null||validNumber(s.settings.targetWeight))||!(s.settings.waterGoal===null||validNumber(s.settings.waterGoal))||typeof s.settings.usdaKey!=='string')fail();
  return s;
}
