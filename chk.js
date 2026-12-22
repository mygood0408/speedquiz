const T=require('./words.js');const fs=require('fs');
(async()=>{let bad=[],n=0;const jobs=[];for(const k in T){console.log(k,T[k].length);for(const e of T[k])for(const u of e.pics)jobs.push([e.word,u])}
await Promise.all(jobs.map(async([w,u])=>{n++;if(u.startsWith('img/')){if(!fs.existsSync(u))bad.push(w+' '+u);return}
 const r=await fetch(u,{method:'HEAD',signal:AbortSignal.timeout(60000)}).catch(e=>({status:e.name}));if(r.status!==200)bad.push(w+' '+r.status+' '+decodeURIComponent(u.split('assets/')[1]))}));
console.log('pics',n,'bad',bad.length);bad.forEach(b=>console.log(b))})();
