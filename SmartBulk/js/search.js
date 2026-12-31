import {nutrition,uid} from './model.js';
const numeric=x=>x!==null&&x!==undefined&&x!==''&&Number.isFinite(Number(x))&&Number(x)>=0?Number(x):null;
async function json(url){
  const response=await fetch(url,{signal:AbortSignal.timeout?AbortSignal.timeout(18000):undefined});
  if(!response.ok)throw new Error('Food service returned '+response.status+'. Try again later.');
  return response.json();
}
function offFood(p){
  const n=p.nutriments||{};
  return {id:uid(),name:(p.product_name||p.generic_name||'Packaged food')+(p.brands?' · '+p.brands:''),grams:100,serving:'100 g',source:'Open Food Facts',favorite:false,
    nutrients:nutrition([numeric(n['energy-kcal_100g']),numeric(n.proteins_100g),numeric(n.carbohydrates_100g),numeric(n.fat_100g),numeric(n.sodium_100g)===null?null:Number(n.sodium_100g)*1000,numeric(n.sugars_100g),numeric(n.fiber_100g)])};
}
export async function barcodeLookup(code){
  if(!/^\d{8,14}$/.test(code))throw new Error('Enter the 8–14 digits printed below the barcode.');
  const data=await json('https://world.openfoodfacts.org/api/v2/product/'+code+'.json?fields=product_name,generic_name,brands,nutriments');
  if(data.status!==1||!data.product)throw new Error('Barcode not found. Try the nutrition label or manual entry.');
  return [offFood(data.product)];
}
export async function searchUSDA(query,key){
  const url=new URL('https://api.nal.usda.gov/fdc/v1/foods/search');
  url.search=new URLSearchParams({query,api_key:key||'DEMO_KEY',pageSize:'15'});
  const data=await json(url);
  // Search output is per 100 g. FDC nutrient IDs avoid ambiguous nutrient names.
  return (data.foods||[]).map(p=>{
    const get=(ids,unit)=>{for(const id of ids){const n=(p.foodNutrients||[]).find(n=>n.nutrientId===id&&(!unit||String(n.unitName).toLowerCase()===unit)); if(n&&numeric(n.value)!==null)return Number(n.value);}return null;};
    return {id:uid(),name:p.description||'USDA food',grams:100,serving:'100 g',source:'USDA FoodData Central · '+p.fdcId,favorite:false,nutrients:nutrition([get([1008,2047,2048],'kcal'),get([1003],'g'),get([1005],'g'),get([1004],'g'),get([1093],'mg'),get([2000,1063],'g'),get([1079],'g')])};
  });
}
