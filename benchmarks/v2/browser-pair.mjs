// Read only frozen public Git blobs. Never import or execute kit code.
import {readFileSync as read,writeFileSync,mkdirSync} from 'node:fs'
import {createServer} from 'node:http'
import {cpus} from 'node:os'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {join,resolve,basename} from 'node:path'
import {chromium,webkit} from 'playwright'
import assert from 'node:assert/strict'
const [kit,results]=process.argv.slice(2)
assert(kit&&results,'Usage: node benchmarks/v2/browser-pair.mjs /path/to/kit NEW_RESULTS_DIRECTORY')
const destination=resolve(results)
mkdirSync(destination)
const sha=s=>createHash('sha256').update(s).digest('hex')
const delivery='ccfc46d4ca1fa7f90485fc7b5f8726fb849f54ff'
const blob=path=>execFileSync('git',['--no-replace-objects','-C',resolve(kit),'cat-file','blob',path],
 {maxBuffer:6*1024*1024,env:{...process.env,GIT_NO_LAZY_FETCH:'1'}})
const index=blob(delivery+':published/index.json')
assert.equal(sha(index),'4b2361ed8adbb7bec1cb2cb9e633eca5eba45957a786ae6acb161f6a61daf9d2')
const worlds=[]
const variants=[]
for(const {coord,head,records,hidden} of JSON.parse(index).sites){
  if(hidden)continue
  const {blobs}=records.find(row=>row.rev===head)
  const prefix=head+':worlds/'+coord.replace(',','/')+'/'
  const source=blob(prefix+'forms.pipe').toString('utf8')
  const raw=blob(prefix+'world.json')
  assert.equal(sha(source),blobs.forms)
  assert.equal(sha(raw),blobs.manifest)
  const recipe=JSON.parse(raw)
  const {seed,programs,hashes}=recipe
  assert.deepEqual(Object.keys(hashes),['forms.pipe'])
  const input={source,seed,programs}
  worlds.push({coord,input})
  for(const id of Object.keys(recipe.variants??{})){
    const edited={...recipe,programs:{...programs,...recipe.variants[id].programs}}
    assert.equal(edited.seed,seed)
    assert.deepEqual(edited.hashes,hashes)
    const changed=Object.keys(programs).filter(k=>programs[k]!==edited.programs[k])
    variants.push({coord,id,input,edit:{...input,programs:edited.programs},changed})
  }
}
assert.equal(worlds.length,26)
assert.equal(variants.length,8)
const files={v1:new URL('../v1/dist/worker-BIR_Y_e8.js',import.meta.url),
 v2:new URL('../../dist/worker-CNQSn6Pt.js',import.meta.url)}
const assets={},pins={}
for(const [key,file] of Object.entries(files)){
  const bytes=read(file)
  assets['/'+key+'.js']=bytes
  pins[key]={name:basename(file.pathname),bytes:bytes.length,sha256:sha(bytes)}
}
assert.equal(pins.v1.sha256,'0882e550446ef1eb4b3d9cf2d39e7a649915badf10da99c754cf18a347d72a26')
assert.equal(pins.v2.sha256,'e4f22cb9ef5d40b1c84d167610a069f206484ca0c7724e649f769b28fe262e6b')
console.log(pins)
const server=createServer((req,res)=>{
  if(assets[req.url])res.writeHead(200,{'Content-Type':'text/javascript','Cache-Control':'public, max-age=3600'}).end(assets[req.url])
  else if(req.url==='/')res.writeHead(200,{'Content-Type':'text/html'}).end('<!doctype html>WNE v2 comparison')
  else res.writeHead(404).end()
})
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
const provenance={pins,delivery,node:process.version,cpu:cpus()[0].model,warmups:1,rounds:3}
try {
  for(const [browser,driver] of Object.entries({chromium,webkit})){
    const b=await driver.launch()
    try{
      const page=await b.newPage()
      await page.goto('http://127.0.0.1:'+server.address().port)
      page.on('console',m=>console.log(browser,m.text()))
      const data=await page.evaluate(async({worlds,variants})=>{
        const oneShot=worlds.map(({coord})=>({coord,v1:[],v2:[]}))
        const edits=variants.map(({coord,id,changed})=>({coord,id,changed,full:[],session:[],prime:[]}))
        const gaps={v1:[],v2:[],full:[],session:[],prime:[]}
        const spawn=k=>new Worker('/'+k+'.js',{type:'module'})
        const check=(v,msg)=>{if(!v)throw Error(msg)}
        // Give each buffer its own entry with type, byte size and object key.
        // Include material, fuel, ordering, graph, attribute metadata and channels.
        async function digest(out){
          const views=[]
          let bytes=0
          function collect(value){
            if(ArrayBuffer.isView(value)){
              const typed={kind:value.constructor.name,offset:bytes,size:value.byteLength}
              views.push(new Uint8Array(value.buffer,value.byteOffset,value.byteLength))
              bytes+=value.byteLength
              return typed
            }
            if(Array.isArray(value))return value.map(collect)
            if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(key=>[key,collect(value[key])]))
            return value
          }
          const metadata=new TextEncoder().encode(JSON.stringify(collect({parts:out.parts,graph:out.graph})))
          const all=new Uint8Array(metadata.length+1+bytes)
          all.set(metadata)
          let off=metadata.length+1
          for(const view of views){all.set(view,off);off+=view.length}
          const sha256=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',all)),b=>b.toString(16).padStart(2,'0')).join('')
          return {sha256,bytes,parts:out.parts.length,custom:out.parts.filter(pt=>pt.custom).length,triangles:out.parts.reduce((s,p)=>s+p.index.length/3,0)}
        }
        function run(data,group,worker,measure){
          return new Promise((resolve,reject)=>{
            let last=performance.now()
            const tick=setInterval(()=>{const t=performance.now();if(measure)gaps[group].push(t-last);last=t},10)
            const timeout=setTimeout(()=>{cleanup();reject(Error('timeout '+group))},12000)
            function cleanup(){clearInterval(tick);clearTimeout(timeout)}
            const start=performance.now()
            worker??=spawn(group==='v1'?'v1':'v2')
            worker.onerror=e=>{cleanup();reject(Error(group+': '+e.message))}
            worker.onmessage=({data})=>{
              const dt=performance.now()-start
              cleanup()
              if(data.error){reject(Error(data.error));return}
              resolve({dt,data,worker})
            }
            worker.postMessage(data)
          })
        }
        function compare(row,stats){
          check(!row.stats||row.stats.sha256===stats.sha256,'buffer mismatch '+row.coord+' '+row.id)
          row.stats=stats
        }
        for(let round=0;round<4;round++){
          const t=performance.now()
          for(let j=0;j<worlds.length;j++){
            const i=round%2?worlds.length-j-1:j
            const row=oneShot[i]
            for(const k of (round+i)%2?['v2','v1']:['v1','v2']){
              const result=await run(worlds[i].input,k,null,round)
              result.worker.terminate()
              if(round)row[k].push(result.dt)
              compare(row,await digest(result.data))
            }
          }
          console.log('default round '+round+' ms '+Math.round(performance.now()-t))
        }
        for(let round=0;round<4;round++){
          const t=performance.now()
          for(let j=0;j<variants.length;j++){
            const i=round%2?variants.length-j-1:j
            const row=edits[i]
            const {input,edit,changed}=variants[i]
            for(const k of (round+i)%2?['session','full']:['full','session']){
              let worker
              if(k==='session'){
                const prime=await run({...input,session:true},'prime',null,round)
                worker=prime.worker
                if(round)row.prime.push(prime.dt)
                compare(oneShot.find(r=>r.coord===row.coord),await digest(prime.data))
                check(prime.data.stats.reused.length===0,'unexpected previous build')
                // Mutate a client buffer. This must not poison the worker cache.
                prime.data.parts[0].position.fill(NaN)
              }
              const result=await run(worker?{...edit,session:true}:edit,k,worker,round)
              result.worker.terminate()
              if(round)row[k].push(result.dt)
              compare(row,await digest(result.data))
              if(k==='session'){
                const {built,reused}=result.data.stats
                check(JSON.stringify(built.toSorted())===JSON.stringify(changed.toSorted()),'wrong invalidation '+row.coord)
                check(reused.length+built.length===row.stats.parts,'unaccounted parts')
                row.reusedPrograms=row.stats.custom-built.length
                row.reusedParts=reused.length
              }
            }
          }
          console.log('edit round '+round+' ms '+Math.round(performance.now()-t))
        }
        return {oneShot,edits,gaps}
      },{worlds,variants})
      const report={...provenance,browser,version:b.version(),...data}
      writeFileSync(join(destination,'worker-'+browser+'.json'),JSON.stringify(report,null,2)+'\n')
    }finally{await b.close()}
  }
}finally{server.close()}
