import {identity,allowed} from "./auth.mjs"
const catalog=[
 {
  "id": "topic1",
  "icon": "🎬",
  "title": "Монтаж коротких видео",
  "cat": "Творчество",
  "min": 30,
  "teach": "Монтаж",
  "want": "Геометрия",
  "detail": "Алгебра: квадратные уравнения"
 },
 {
  "id": "topic2",
  "icon": "🐍",
  "title": "Основы Python с нуля",
  "cat": "IT",
  "min": 45,
  "teach": "Python",
  "want": "Английский",
  "detail": "Английский для собеседований"
 },
 {
  "id": "topic3",
  "icon": "🎸",
  "title": "Три аккорда на гитаре",
  "cat": "Творчество",
  "min": 30,
  "teach": "Гитара",
  "want": "Рисование",
  "detail": "Рисование в Procreate"
 },
 {
  "id": "topic4",
  "icon": "🇬🇧",
  "title": "Разговорный английский",
  "cat": "Языки",
  "min": 30,
  "teach": "Английский",
  "want": "Шахматы",
  "detail": "Игра в шахматы"
 },
 {
  "id": "topic5",
  "icon": "📐",
  "title": "Геометрия для ЕГЭ",
  "cat": "Учёба",
  "min": 60,
  "teach": "Геометрия",
  "want": "Фото",
  "detail": "Фотография и обработка"
 },
 {
  "id": "topic6",
  "icon": "🏊",
  "title": "Техника плавания кролем",
  "cat": "Спорт",
  "min": 45,
  "teach": "Плавание",
  "want": "Гитара",
  "detail": "Верстка сайта"
 },
 {
  "id": "topic7",
  "icon": "♟️",
  "title": "Шахматные дебюты",
  "cat": "Учёба",
  "min": 30,
  "teach": "Шахматы",
  "want": "Биты",
  "detail": "Битмейкинг"
 },
 {
  "id": "topic8",
  "icon": "🇯🇵",
  "title": "Хирагана за один вечер",
  "cat": "Языки",
  "min": 30,
  "teach": "Японский",
  "want": "Монтаж",
  "detail": "Подготовка к ОГЭ по химии"
 },
 {
  "id": "topic9",
  "icon": "📖",
  "title": "Сочинение ЕГЭ по русскому",
  "cat": "Учёба",
  "min": 45,
  "teach": "Русский язык",
  "want": "Математика",
  "detail": ""
 },
 {
  "id": "topic10",
  "exam": "ЕГЭ",
  "icon": "🧮",
  "title": "Профильная математика: задачи 1–12",
  "cat": "Учёба",
  "min": 60,
  "teach": "Математика",
  "want": "Русский язык",
  "detail": ""
 },
 {
  "id": "topic11",
  "icon": "⚗️",
  "title": "Химия ОГЭ: расчётные задачи",
  "cat": "Учёба",
  "min": 30,
  "teach": "Химия",
  "want": "Английский",
  "detail": ""
 }
]
const subjects=[...new Set(["Монтаж","Python","Гитара","Шахматы","Плавание","Японский","Рисование","Фото","Биты","Дизайн","Музыка","Программирование","Спорт","Верстка сайта",...catalog.map(o=>o.detail).filter(Boolean),..."Математика,Русский язык,Английский,Физика,Информатика,Химия,Биология,История,Литература,Геометрия,Алгебра,География,Обществознание,Немецкий язык,Французский язык,Окружающий мир".split(",")])]
const reply=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store"}})
function check(ok,msg="Действие недоступно. Обнови страницу."){if(!ok)throw new RangeError(msg)}
function field(s,n){check(typeof s==="string"&&s.trim()&&s.length<=n,"Проверь заполнение полей");return s.trim()}
export async function api(req,db){
 if(!allowed(req))return reply({error:"Обнови страницу"},403)
 const uid=await identity(req,db)
 if(!uid)return reply({login:true},401)
 try{
 const raw=await req.text()
 check(raw.length<5000)
 const {op,id,name,cls,title,teach,want,cat,min,body,room,give,learn,exchange}=JSON.parse(raw)
 for(let i=0;i<5;i++){
 const row=await db.prepare("SELECT * FROM skillswap.school WHERE id=2").first()
 const state=row?JSON.parse(row.data):{users:[],offers:[],rooms:[]}
 const {users,offers,rooms}=state
 let me=users.find(u=>u.uid===uid)
 const user=k=>users.find(u=>u.k===k)
 const uuid=()=>crypto.randomUUID()
 const myRooms=()=>rooms.filter(r=>r.people.includes(me.k))
 const active=r=>!["done","cancel"].includes(r.status)
 const interests=users.flatMap(u=>u.pairs||[])
 let opened
 if(op==="profile"){
 const nick=field(name,24)
 check(!users.some(u=>u!==me&&u.name.toLowerCase()===nick.toLowerCase()),"Псевдоним уже занят")
 if(!me){me={uid,k:uuid(),bal:60,taught:0,blocked:[]};users.push(me)}
 if(give!==undefined||learn!==undefined){
 const valid=a=>Array.isArray(a)&&a.length>0&&a.length<=4&&new Set(a).size===a.length&&a.every(x=>typeof x==="string"&&x.trim()&&x.length<=32)
 check(valid(give)&&valid(learn)&&!give.some(x=>learn.includes(x)),"Выбери разные навыки для обмена")
 me.give=give;me.learn=learn
 me.pairs=give.flatMap(teach=>learn.map(want=>me.pairs?.find(p=>p.teach===teach&&p.want===want)||{id:uuid(),owner:me.k,teach,want}))
 }
 me.name=nick;me.cls=field(cls||"—",10)
 }else if(!me)return reply({setup:true})
 else if(op==="read"){
 const visible=u=>!me.blocked.includes(u.k)&&!u.blocked.includes(me.k)
 const chat=myRooms().find(r=>r.id===room)
 const messages=chat?(await db.prepare("SELECT * FROM skillswap.messages WHERE room=? ORDER BY id DESC LIMIT 100").bind(room).all()).results.reverse():[]
 const requests=rooms.filter(r=>r.status==="seek"&&r.people[0]!==me.k&&visible(user(r.people[0]))).map(({id,title,cost,people})=>({id,title,cost,owner:people[0]}))
 return reply({catalog,give:me.give||[],learn:me.learn||[],interests:interests.filter(o=>visible(user(o.owner))),subjects,requests,me:me.k,bal:me.bal,blocked:me.blocked,users:users.map(({k,name,cls,taught})=>({k,name,cls,taught})),offers:offers.filter(o=>visible(user(o.owner))),rooms:myRooms(),messages})
 }else if(op==="topic"){
 const item=catalog.find(o=>o.id===id)
 check(item,"Выбери занятие из каталога")
 const key="topic:"+me.k+":"+item.id
 check(!rooms.some(r=>active(r)&&r.key===key),"У тебя уже есть заявка на это занятие")
 if(exchange)check(me.give?.includes(exchange)&&exchange!==item.teach,"Выбери навык из своего профиля")
 opened=uuid()
 const label=item.title+(exchange?" ⇄ "+exchange:"")
 rooms.unshift({id:opened,people:[me.k],key,cost:exchange?0:item.min,title:label,duration:item.min,subject:true,status:"seek",yes:[],finished:[]})
 }else if(op==="subject"){
 const subject=field(title,64)
 check([15,30,45,60].includes(min)&&subjects.includes(subject),"Выбери предмет и длительность")
 const key="lesson:"+me.k+":"+subject
 check(!rooms.some(r=>active(r)&&r.key===key),"Уже есть заявка на эту тему")
 opened=uuid()
 rooms.unshift({id:opened,people:[me.k],key,cost:min,title:subject,subject:true,status:"seek",yes:[],finished:[]})
 }else if(op==="respond"){
 const r=rooms.find(x=>x.id===id&&x.status==="seek")
 check(r,"На заявку уже ответили или её отменили")
 const learner=user(r.people[0])
 check(learner!==me&&!learner.blocked.includes(me.k)&&!me.blocked.includes(learner.k))
 r.people.push(me.k);r.yes=[me.k];r.status="wait";opened=r.id
 }else if(op==="add"){
 check([15,30,45,60].includes(min)&&offers.filter(o=>o.owner===me.k).length<20,"Проверь длительность и лимит в 20 предложений")
 offers.unshift({id:uuid(),title:field(title,60),teach:field(teach,32),want:field(want,32),cat:field(cat,22),min,owner:me.k})
 }else if(op==="remove"){
 const n=offers.findIndex(o=>o.id===id&&o.owner===me.k);check(n>=0);offers.splice(n,1)
 }else if(op==="book"||op==="swap"){
 check(Array.isArray(id)&&(op==="book"?id.length===1:[2,3].includes(id.length)))
 const pool=op==="swap"?offers.concat(interests):offers
 const list=id.map(x=>pool.find(o=>o.id===x));check(list.every(Boolean))
 const people=list.map(o=>o.owner)
 if(op==="book")people.unshift(me.k)
 else check(people[0]===me.k&&list.every((o,j)=>o.teach===list[(j+1)%list.length].want))
 check(new Set(people).size===people.length&&people.every(p=>!user(p).blocked.some(b=>people.includes(b))))
 const key=op==="book"?me.k+id[0]:[...id].sort().join()
 check(!rooms.some(r=>active(r)&&r.key===key),"Уже есть активная заявка")
 const cost=op==="book"?list[0].min:0
 check(me.bal>=cost,"Недостаточно минут")
 me.bal-=cost
 opened=uuid()
 rooms.unshift({id:opened,people,key,cost,title:cost?list[0].title:list.map(o=>user(o.owner).name+" → "+o.teach).join(" · "),status:"wait",yes:[me.k],finished:[]})
 }else{
 const cancel=r=>{if(!r.subject||r.status==="live")user(r.people[0]).bal+=r.cost;r.status="cancel"}
 if(op==="block"){
 check(user(id)&&id!==me.k)
 if(me.blocked.includes(id))me.blocked=me.blocked.filter(k=>k!==id)
 else{me.blocked.push(id);myRooms().filter(r=>active(r)&&r.people.includes(id)).forEach(cancel)}
 }else{
 const r=myRooms().find(r=>r.id===id);check(r&&active(r))
 if(op==="cancel")cancel(r)
 else if(op==="accept"){
 check(r.status==="wait"&&!r.yes.includes(me.k))
 if(r.subject){
 check(me.k===r.people[0]&&me.bal>=r.cost,"Недостаточно минут для подтверждения")
 me.bal-=r.cost
 }
 r.yes.push(me.k)
 if(r.yes.length===r.people.length)r.status="live"
 }else if(op==="finish"){
 check(r.status==="live"&&!r.finished.includes(me.k));r.finished.push(me.k)
 if(r.finished.length===r.people.length){
 r.status="done";const teacher=user(r.people[1]);teacher.bal+=r.cost;teacher.taught+=r.cost
 }
 }else if(op==="send"){
 check(r.status==="live")
 const result=await db.prepare("INSERT INTO skillswap.messages(room,sender,body,time) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM skillswap.school WHERE id=2 AND rev=?)").bind(id,me.k,field(body,600),Date.now(),row.rev).run()
 if(result.meta.changes)return reply({ok:true})
 continue
 }else check(false)
 }}
 // Commit the reservation and all related balance changes together.
 const data=JSON.stringify(state)
 const result=await (row?db.prepare("UPDATE skillswap.school SET data=?,rev=rev+1 WHERE id=2 AND rev=?").bind(data,row.rev):db.prepare("INSERT INTO skillswap.school VALUES(2,1,?) ON CONFLICT DO NOTHING").bind(data)).run()
 if(result.meta.changes)return reply({ok:true,opened})
 }
 return reply({error:"Данные изменились. Повтори действие."},409)
 }catch(e){return reply({error:e instanceof RangeError?e.message:"Не удалось выполнить запрос. Попробуй ещё раз."},400)}
}
