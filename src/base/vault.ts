// Pictures live in the browser's IndexedDB, on the player's own device. localStorage keeps only the
// small progress record, so a full photo shelf can never stop finds, friends or the bag from saving.
// Every call rejects when IndexedDB is unavailable (some private windows); callers fall back.
type Shelf='moments'|'album'
let opened:Promise<IDBDatabase>|undefined
function shelf(name:Shelf,mode:IDBTransactionMode){
  opened??=new Promise((ok,no)=>{
    const r=indexedDB.open('kkiruk',1)
    r.onupgradeneeded=()=>{
      r.result.createObjectStore('moments')
      r.result.createObjectStore('album')
    }
    r.onsuccess=()=>ok(r.result)
    r.onerror=()=>no(r.error)
  })
  return opened.then(db=>db.transaction(name,mode).objectStore(name))
}
const result=<V>(r:IDBRequest<V>)=>new Promise<V>((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})
export const vault={
  get:<V>(name:Shelf,key:number)=>shelf(name,'readonly').then(s=>result(s.get(key)) as Promise<V|undefined>),
  put:(name:Shelf,key:number,value:unknown)=>shelf(name,'readwrite').then(s=>result(s.put(value,key))),
  remove:(name:Shelf,key:number)=>shelf(name,'readwrite').then(s=>result(s.delete(key))),
  keys:(name:Shelf)=>shelf(name,'readonly').then(s=>result(s.getAllKeys()) as Promise<number[]>)
}
