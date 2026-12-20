import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
const file=name=>process.argv[2]?resolve(process.argv[2],name):new URL(name,import.meta.url)
const read=name=>JSON.parse(readFileSync(file(name)))
const median=ns=>{const a=ns.toSorted((a,b)=>a-b);return (a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2}
const rounded=(n,d=2)=>Number(n.toFixed(d))
const sum=xs=>xs.reduce((s,v)=>s+v,0)
const geomean=xs=>Math.exp(sum(xs.map(Math.log))/xs.length)
const paired=(rows,before,after)=>{
 const a=rows.map(r=>median(r[before]))
 const b=rows.map(r=>median(r[after]))
 // Some browsers quantize very fast calls to zero milliseconds.
 const ratios=a.map((v,i)=>v/b[i])
 const resolved=a.every(v=>v>0)&&b.every(v=>v>0)
 return {n:rows.length,wins:a.filter((v,i)=>v>b[i]).length,
   baselineMs:rounded(median(a)),candidateMs:rounded(median(b)),
   medianSavingsMs:rounded(median(a.map((v,i)=>v-b[i]))),
   geometricMean:resolved?rounded(geomean(ratios),4):null,
   min:resolved?rounded(Math.min(...ratios)):null,max:resolved?rounded(Math.max(...ratios)):null}
}
let previous
const rows=[]
for(const browser of ['chromium','webkit']){
 const report=read('worker-'+browser+'.json')
 const {oneShot,edits,pins,gaps}=report
 if(previous){
   assert.deepEqual(pins,previous.pins)
   assert.deepEqual(oneShot.map(r=>r.stats),previous.oneShot.map(r=>r.stats))
   assert.deepEqual(edits.map(r=>r.stats),previous.edits.map(r=>r.stats))
 }
 assert.equal(oneShot.length,26)
 assert.equal(edits.length,8)
 assert.equal(new Set(oneShot.map(r=>r.coord)).size,26)
 assert.equal(new Set(edits.map(r=>r.coord+'/'+r.id)).size,8)
 for(const row of [...oneShot,...edits]){
   for(const key of row.id?['full','prime','session']:['v1','v2']){
     assert.equal(row[key].length,3)
     assert(row[key].every(x=>Number.isFinite(x)&&x>=0))
   }
 }
 const ticks=Object.fromEntries(Object.entries(gaps).filter(([,g])=>g.length).map(([k,g])=>{
   const sorted=g.toSorted((a,b)=>a-b)
   return [k,{ticks:g.length,p95Ms:rounded(sorted[Math.ceil(.95*g.length)-1]),maxMs:rounded(sorted.at(-1)),over50ms:g.filter(v=>v>50).length}]
 }))
 const actual=edits.filter(x=>x.changed.length)
 const same=edits.filter(x=>!x.changed.length)
 rows.push({browser,version:report.version,
  defaults:paired(oneShot,'v1','v2'),
  allVariants:paired(edits,'full','session'),
  programsChanged:paired(actual,'full','session'),
  geometryUnchanged:paired(same,'full','session'),
  programs:sum(oneShot.map(r=>r.stats.custom)),
  variantPrograms:sum(edits.map(r=>r.stats.custom)),
  variantProgramHits:sum(edits.map(r=>r.reusedPrograms)),
  ticks})
 previous=report
}
const {pins,delivery,node,cpu}=previous
const output=JSON.stringify({pins,delivery,node,cpu,rows},null,2)+'\n'
if(process.argv[2])writeFileSync(file('worker-summary.json'),output)
else assert.deepEqual(JSON.parse(output),read('worker-summary.json'))
console.log(output)
