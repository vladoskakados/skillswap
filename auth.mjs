import {promisify} from "node:util"
import {randomBytes,scrypt,timingSafeEqual,createHash} from 'node:crypto'
import {Buffer} from 'node:buffer'
const derive=promisify(scrypt)
const hash=s=>createHash("sha256").update(s).digest("hex")
const ttl=14*86400
const cookie=(value,age)=>'__Host-swap='+value+'; Max-Age='+age+'; Path=/; Secure; HttpOnly; SameSite=Lax'
const token=req=>hash(req.headers.get('cookie')?.match(/(?:^|;\s*)__Host-swap=([a-f0-9]{64})(?:;|$)/)?.[1]||'')
const response=(body,status=200,c)=>Response.json(body,{status,headers:{'Cache-Control':'no-store',...(c?{'Set-Cookie':c}:{})}})
export async function identity(req,db){
 const row=await db.prepare("SELECT uid FROM skillswap.sessions WHERE token=? AND expires>?").bind(token(req),Date.now()).first()
 return row?.uid
}
export function allowed(req){
 return req.method==='POST'&&req.headers.get('content-type')==='application/json'&&(!req.headers.has('origin')||req.headers.get('origin')===new URL(req.url).origin)
}
export async function auth(req,db){
 if(!allowed(req))return response({error:'Обнови страницу'},403)
 const raw=await req.text()
 if(raw.length>1500)return response({error:'Проверь данные'},400)
 const {op,login,password}=JSON.parse(raw)
 if(op==='logout'){
 await db.prepare("DELETE FROM skillswap.sessions WHERE token=?").bind(token(req)).run()
 return response({ok:true},200,cookie('',0))
 }
 const user=typeof login==='string'?login.trim().toLowerCase():''
 if(!['register','login'].includes(op)||!/^[a-zа-яё0-9_-]{3,30}$/u.test(user)||typeof password!=='string'||password.length<10||password.length>128)
 return response({error:'Логин от 3 до 30 символов. Пароль от 10 до 128 символов.'},400)
 const now=Date.now(),period=600000
 const key=hash((req.headers.get('x-client-ip')||'shared')+':'+Math.floor(now/period))
 const counter=await db.prepare("INSERT INTO skillswap.limits VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET hits=limits.hits+1 RETURNING hits").bind(key,now+period).first()
 if(counter.hits>40)return response({error:'Много попыток. Попробуй через 10 минут.'},429)
 const account=await db.prepare("SELECT * FROM skillswap.accounts WHERE login=?").bind(user).first()
 const salt=account?.salt||randomBytes(16).toString('hex')
 const digest=await derive(password,salt,32,{N:16384,r:8,p:5})
 const uid=account?.uid||crypto.randomUUID()
 if(op==='register'){
 const result=await db.prepare("INSERT INTO skillswap.accounts VALUES(?,?,?,?) ON CONFLICT DO NOTHING").bind(user,uid,salt,digest.toString('hex')).run()
 if(!result.meta.changes)return response({error:'Логин занят. Выбери другой или войди.'},409)
 }else if(!account||!timingSafeEqual(digest,Buffer.from(account.digest,'hex')))return response({error:'Проверь логин и пароль.'},401)
 const secret=randomBytes(32).toString('hex')
 await db.prepare("DELETE FROM skillswap.sessions WHERE token=? OR expires<=?").bind(token(req),now).run()
 await db.prepare("DELETE FROM skillswap.limits WHERE expires<=?").bind(now).run()
 await db.prepare("INSERT INTO skillswap.sessions VALUES(?,?,?)").bind(hash(secret),uid,now+ttl*1000).run()
 return response({ok:true},200,cookie(secret,ttl))
}
