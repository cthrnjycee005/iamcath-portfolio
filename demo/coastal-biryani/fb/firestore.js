// A tiny stand-in for Firestore that keeps everything in this browser (localStorage).
// Used only by the portfolio demo, so visitors can try the system without touching real data.
const KEY="cbDemo:v1";
let S={};try{S=JSON.parse(localStorage.getItem(KEY)||"{}")}catch(e){S={}}
export const FRESH=!localStorage.getItem(KEY);
const subs=new Set();
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){console.warn("Demo storage is full",e)}}
function notify(){subs.forEach(s=>{try{s()}catch(e){console.error(e)}})}
addEventListener("storage",e=>{if(e.key===KEY){try{S=JSON.parse(e.newValue||"{}")}catch(x){S={}}notify()}});
const clone=v=>v===undefined?undefined:JSON.parse(JSON.stringify(v));
const rid=()=>Math.random().toString(36).slice(2,10)+Date.now().toString(36).slice(-4);
const join=(a,b)=>a?a+"/"+b:b;
function mkDoc(path){const i=path.lastIndexOf("/");return{type:"doc",path,id:path.slice(i+1),parent:mkCol(path.slice(0,i))}}
function mkCol(path){return{type:"col",path,id:path.slice(path.lastIndexOf("/")+1)}}
export const getFirestore=()=>({type:"db",path:""});
export function collection(base,...segs){let p=base.path||"";segs.forEach(s=>p=join(p,s));return mkCol(p)}
export function doc(base,...segs){if(base.type==="col"&&!segs.length)return mkDoc(join(base.path,rid()));let p=base.path||"";segs.forEach(s=>p=join(p,String(s)));return mkDoc(p)}
export const orderBy=(f,dir="asc")=>({k:"o",f,dir});
export const limit=n=>({k:"l",n});
export const increment=n=>({__inc:n});
export const query=(col,...cons)=>({type:"query",col,cons,path:col.path});
function setPath(o,key,val){const ks=key.split(".");let t=o;for(let i=0;i<ks.length-1;i++){if(typeof t[ks[i]]!=="object"||t[ks[i]]===null)t[ks[i]]={};t=t[ks[i]]}
  const last=ks[ks.length-1];if(val&&typeof val==="object"&&"__inc" in val)t[last]=(+t[last]||0)+val.__inc;else t[last]=clone(val)}
function deepMerge(t,s){for(const k in s){const v=s[k];if(v&&typeof v==="object"&&!Array.isArray(v)&&!("__inc" in v)){if(typeof t[k]!=="object"||t[k]===null||Array.isArray(t[k]))t[k]={};deepMerge(t[k],v)}else setPath(t,k,v)}return t}
function applySet(ref,data,opt){const cur=opt&&opt.merge&&S[ref.path]?S[ref.path]:{};S[ref.path]=deepMerge(opt&&opt.merge?cur:{},data)}
function applyUpdate(ref,data){if(!S[ref.path])throw new Error("No document to update: "+ref.path);for(const k in data)setPath(S[ref.path],k,data[k])}
function snapDoc(path){const d=S[path];const ref=mkDoc(path);return{id:ref.id,ref,exists:()=>d!==undefined,data:()=>clone(d)}}
function list(q){const col=q.type==="query"?q.col:q;const pre=col.path+"/";let ids=Object.keys(S).filter(p=>p.startsWith(pre)&&!p.slice(pre.length).includes("/"));
  let rows=ids.map(p=>({p,d:S[p]}));const cons=q.cons||[];
  cons.filter(c=>c.k==="o").reverse().forEach(c=>rows.sort((a,b)=>{const x=a.d[c.f],y=b.d[c.f];const r=x===y?0:(x===undefined?-1:y===undefined?1:x<y?-1:1);return c.dir==="desc"?-r:r}));
  const l=cons.find(c=>c.k==="l");if(l)rows=rows.slice(0,l.n);return rows.map(r=>snapDoc(r.p))}
function qsnap(docs,changes){return{docs,size:docs.length,empty:!docs.length,forEach:f=>docs.forEach(f),docChanges:()=>changes}}
export async function getDoc(ref){return snapDoc(ref.path)}
export async function getDocs(q){const d=list(q);return qsnap(d,d.map(x=>({type:"added",doc:x})))}
export async function setDoc(ref,data,opt){applySet(ref,data,opt);save();notify()}
export async function updateDoc(ref,data){applyUpdate(ref,data);save();notify()}
export async function deleteDoc(ref){delete S[ref.path];Object.keys(S).forEach(p=>{if(p.startsWith(ref.path+"/"))delete S[p]});save();notify()}
export async function addDoc(col,data){const ref=doc(col);applySet(ref,data);save();notify();return ref}
export function writeBatch(){const ops=[];return{set(r,d,o){ops.push(()=>applySet(r,d,o));return this},update(r,d){ops.push(()=>applyUpdate(r,d));return this},
  delete(r){ops.push(()=>{delete S[r.path]});return this},async commit(){ops.forEach(f=>f());save();notify()}}}
export function onSnapshot(target,cb,err){let last=null,prev=new Map();
  const run=()=>{if(target.type==="doc"){const s=snapDoc(target.path),j=JSON.stringify(S[target.path]??null);if(j===last)return;last=j;cb(s);return}
    const docs=list(target),now=new Map(docs.map(d=>[d.id,JSON.stringify(S[d.ref.path])])),j=JSON.stringify([...now]);if(j===last)return;last=j;
    const ch=[];docs.forEach(d=>{if(!prev.has(d.id))ch.push({type:"added",doc:d});else if(prev.get(d.id)!==now.get(d.id))ch.push({type:"modified",doc:d})});
    prev.forEach((v,id)=>{if(!now.has(id))ch.push({type:"removed",doc:snapDoc(target.path+"/"+id)})});prev=now;cb(qsnap(docs,ch))};
  const s=()=>run();subs.add(s);setTimeout(run,0);return()=>subs.delete(s)}
export function resetDemo(){S={};try{localStorage.removeItem(KEY)}catch(e){}}
