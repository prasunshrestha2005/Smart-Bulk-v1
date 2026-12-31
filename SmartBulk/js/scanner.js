// OCR downloads free Tesseract assets on first use; recognition runs on the device.
let loading;
function loadOCR(){
  if(window.Tesseract)return Promise.resolve();
  if(!loading)loading=new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
    script.onload=resolve;script.onerror=()=>{script.remove();loading=null;reject(new Error('OCR could not load. Connect to the internet or enter the label manually.'));};
    document.head.append(script);
  });
  return loading;
}
export async function recognize(file,progress){
  await loadOCR();
  let worker;
  try{
    worker=await window.Tesseract.createWorker('eng',1,{logger:m=>progress(m.status+(typeof m.progress==='number'?' '+Math.round(m.progress*100)+'%':''))});
    const result=await worker.recognize(file);
    return result.data.text;
  }finally{if(worker)await worker.terminate();}
}
// Conservative parser for typical US nutrition labels. Missing fields stay blank.
export function parseLabel(text){
  const lines=text.split(/\r?\n/).map(x=>x.trim());
  const number='(\\d+(?:[.,]\\d+)?)';
  const extract=(pattern,unit='')=>{
    for(const line of lines){const m=line.match(new RegExp(pattern+'\\s*[:=]?\\s*'+number+'\\s*'+unit,'i'));if(m)return Number(m[1].replace(',','.'));}
    return null;
  };
  const serving=lines.find(x=>/serving size/i.test(x))||'';
  const grams=serving.match(/(\d+(?:\.\d+)?)\s*g\b/i);
  return {grams:grams?Number(grams[1]):null,serving:serving.replace(/serving size\s*/i,'').trim()||'1 serving',nutrients:{
    calories:extract('^calories\\b'),protein:extract('^protein\\b','g'),carbs:extract('^total carbohydrate(?:s)?\\b','g'),
    fat:extract('^total fat\\b','g'),sodium:extract('^sodium\\b','mg'),sugar:extract('^total sugars?\\b','g'),fiber:extract('^dietary fib(?:er|re)\\b','g')
  }};
}
