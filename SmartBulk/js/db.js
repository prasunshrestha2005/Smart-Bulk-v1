// One versioned, local IndexedDB document. Saving an entire state is atomic.
let db;
export function openDB(){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('SmartBulkFinal',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('state');
    req.onsuccess=()=>{db=req.result;resolve();};
    req.onerror=()=>reject(req.error);
    req.onblocked=()=>reject(new Error('Close other SmartBulk tabs and try again.'));
  });
}
export function loadState(){
  return new Promise((resolve,reject)=>{
    const r=db.transaction('state','readonly').objectStore('state').get('main');
    r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
  });
}
export function saveState(state){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('state','readwrite');
    tx.objectStore('state').put(state,'main');
    tx.oncomplete=()=>resolve();tx.onabort=tx.onerror=()=>reject(tx.error||new Error('Could not save device data.'));
  });
}
