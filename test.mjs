import {connect} from "./database.mjs"
import {PGlite} from "@electric-sql/pglite"
const sql=new PGlite()
const db=await connect(sql)
import {readFileSync} from "node:fs"
import assert from "node:assert/strict"
import {api} from "./api.mjs"
import {auth} from './auth.mjs'
const cookies={}
async function credentials(op,login,password,cookie=''){
 const r=await auth(new Request('https://test/auth',{method:'POST',headers:{'content-type':'application/json',cookie},body:JSON.stringify({op,login,password})}),db)
 return [r.status,r.headers.get('set-cookie')?.split(';')[0]]
}
async function call(uid,op='read',data={},ok=true){
 if(!cookies[uid])cookies[uid]=(await credentials('register','user'+uid,'test-pass-12345'))[1]
 const r=await api(new Request('https://test/api',{method:'POST',headers:{cookie:cookies[uid],'Content-Type':'application/json'},body:JSON.stringify({op,...data})}),db)
 const v=await r.json();assert.equal(r.ok,ok,JSON.stringify(v));return v
}
for(const name of ['A','B','C'])await call(name,'profile',{name})
async function add(uid,teach,want){
await call(uid,'add',{title:teach,teach,want,min:45,cat:'IT'})
return (await call(uid)).offers[0].id
}
const a=await add('A','X','Z'),b=await add('B','Y','X'),c=await add('C','Z','Y')
const {opened:id}=await call('A','book',{id:[b]})
await call('A','book',{id:[c]},false)
await call('B','accept',{id})
await call('A','send',{id,body:'Привет'})
assert.equal((await call('B','read',{room:id})).messages.length,1)
assert.equal((await call('C','read',{room:id})).messages.length,0)
await call('B','finish',{id})
assert.equal((await call('B')).bal,60)
await call('A','finish',{id})
await call('A','finish',{id},false)
assert.equal((await call('B')).bal,105)
const r=await call('B','book',{id:[c]})
await call('C','cancel',{id:r.opened})
assert.equal((await call('B')).bal,105)
const swap=await call('A','swap',{id:[a,b,c]})
for(const uid of ['B','C'])await call(uid,'accept',{id:swap.opened})
for(const uid of ['C','B','A'])await call(uid,'finish',{id:swap.opened})
assert.equal((await call('A')).bal,15)
console.log('OK')
async function session(headers,data={op:"read"}){
 const response=await api(new Request('https://test/api',{method:"POST",headers:{"content-type":"application/json",...headers},body:JSON.stringify(data)}),db)
 return [response.status,await response.json()]
}
assert.equal((await session({}))[0],401)
assert.equal((await session({'oai-authenticated-user-id':'A'}))[0],401)
assert.equal((await credentials('login','userA','wrong-test-password'))[0],401)
assert.equal((await credentials('register','userA','test-pass-12345'))[0],409)
const [status,cookie]=await credentials('login','userA','test-pass-12345')
assert.equal(status,200)
assert.equal((await session({cookie}))[1].me,(await call('A')).me)
await credentials('logout','','',cookie)
assert.equal((await session({cookie}))[0],401)
assert.equal((await session({cookie:cookies.A}))[0],200)
console.log('Account sessions OK')
const ask=()=>call("C","subject",{title:"Физика",min:30})
const before=(await call("C")).bal
let ticket=(await ask()).opened
await call("C","respond",{id:ticket},false)
await call("C","subject",{title:"Физика",min:30},false)
assert.equal((await call("B")).requests[0].id,ticket)
await call("C","cancel",{id:ticket})
assert.equal((await call("C")).bal,before)
ticket=(await ask()).opened
await call("B","respond",{id:ticket})
await call("A","respond",{id:ticket},false)
assert.equal((await call("C")).bal,before)
await call("C","accept",{id:ticket})
assert.equal((await call("C")).bal,before-30)
await call("C","cancel",{id:ticket})
assert.equal((await call("C")).bal,before)
ticket=(await ask()).opened
await call("A","respond",{id:ticket})
await call("C","accept",{id:ticket})
for(const u of ["A","C"])await call(u,"finish",{id:ticket})
assert.equal((await call("A")).bal,45)
console.log("Subject requests OK")
async function interests(name,give,learn){
 await call(name,'profile',{name,give,learn})
 const data=await call(name)
 assert.deepEqual(data.give,give)
 return data.interests.find(o=>o.owner===data.me).id
}
const x=await interests('E',['Гитара'],['Английский'])
const y=await interests('F',['Английский'],['Гитара'])
await call('E','book',{id:[y]},false)
const direct=await call('E','swap',{id:[x,y]})
await call('F','accept',{id:direct.opened})
assert.equal((await call('E')).rooms[0].status,'live')
for(const u of ['E','F']){
 await call(u,'finish',{id:direct.opened})
 assert.equal((await call(u)).bal,60)
}
const z=await interests('F',['Английский'],['Физика'])
const w=await interests('G',['Физика'],['Гитара'])
await call('E','swap',{id:[x,y]},false)
const three=await call('E','swap',{id:[x,w,z]})
for(const u of ['F','G'])await call(u,'accept',{id:three.opened})
assert.equal((await call('G')).rooms[0].status,'live')
console.log("Direct and three-person profile matching OK")
import vm from 'node:vm'
const page=readFileSync('index.html','utf8')
const matching=page.slice(page.indexOf('function matches()'),page.indexOf('function chats()'))
for(const [second,expected] of [['Гитара','Начать обмен без минут'],['Физика','Запустить цепочку']]){
 const elements={goals:{},chain:{},direct:{}}
 const S={me:1,give:['Гитара'],learn:['Английский'],rooms:[],offers:[],interests:[
 {id:'a',owner:1,teach:'Гитара',want:'Английский'},
 {id:'b',owner:2,teach:'Английский',want:second},
 {id:'c',owner:3,teach:'Физика',want:'Гитара'}]}
 vm.runInNewContext(matching+';matches()', {S,$:id=>elements[id],btn:(op,id,text)=>text,esc:String,box:String,empty:String,nameOf:String})
 assert.ok(elements.direct.innerHTML.includes(expected))
 assert.ok(elements.chain.innerHTML.includes(expected))
 if(second==='Физика'){
  assert.ok(elements.chain.innerHTML.includes('Ты → 3 · <b>Гитара</b><br>3 → 2 · <b>Физика</b><br>2 → тебе · <b>Английский</b>'))
  S.interests[2].owner=2
  S.offers=[{id:'old',owner:1,teach:'Физика',want:'Английский'}]
  vm.runInNewContext(matching+';matches()', {S,$:id=>elements[id],btn:(op,id,text)=>text,esc:String,box:String,empty:String,nameOf:String})
  assert.equal(elements.direct.innerHTML,'')
 }
}
console.log("Matching UI OK")
const inventory=await call('E')
assert.equal(inventory.catalog,undefined)
await call('E','topic',{id:'topic1'},false)
const els={chips:{},q:{value:''},list:{},mylist:{}}
const sandbox={S:{...inventory,offers:[]},$:id=>els[id],btn:(op,id,text)=>text,esc:String,empty:String,box:String,active:()=>false,nameOf:String,cat:'Все',cats:[]}
const feedJS=page.slice(page.indexOf('function feed()'),page.indexOf('function matches()'))
vm.runInNewContext(feedJS+';feed()',sandbox)
assert.ok(els.list.innerHTML.includes('Занятий пока нет'))
assert.ok(!els.list.innerHTML.includes('Монтаж коротких видео'))
const real=await add('F','Гитара','Шахматы')
sandbox.S=await call('E')
vm.runInNewContext('feed()',sandbox)
assert.ok(els.list.innerHTML.includes('Гитара'))
assert.equal(sandbox.S.offers[0].id,real)
await call('F','remove',{id:real})
assert.ok(!(await call('E')).offers.some(o=>o.id===real))
console.log("Only user-created offers OK")
await sql.close()
