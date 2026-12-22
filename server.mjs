import http from 'node:http'
import {readFileSync} from 'node:fs'
import {Pool} from 'pg'
import {connect} from './database.mjs'
import {api} from './api.mjs'
import {auth} from './auth.mjs'
const prod=!!(process.env.RENDER||process.env.NODE_ENV==='production')
if(prod&&!process.env.DATABASE_URL)throw Error('Set DATABASE_URL before deployment')
const client=process.env.DATABASE_URL?new Pool({connectionString:process.env.DATABASE_URL,max:5}):new (await import('@electric-sql/pglite')).PGlite('./.local-data')
const db=await connect(client)
const html=readFileSync(new URL('./index.html',import.meta.url))
const port=Number(process.env.PORT||3000)
http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
 try{
 const base=(prod?'https://':'http://')+req.headers.host
 const url=new URL(req.url,base)
 if(url.origin!==base){res.writeHead(400);return res.end()}
 if(url.pathname==='/'||url.pathname==='/index.html'){
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(html)
 }
 if(url.pathname==='/health'){res.writeHead(200);return res.end('ok')}
 if(!['/api','/auth'].includes(url.pathname)||req.method!=='POST'){res.writeHead(404);return res.end()}
 const chunks=[]
 let size=0
 for await(const part of req){size+=part.length;if(size>20000){res.writeHead(413);return res.end()}chunks.push(part)}
 const headers=new Headers()
 for(const key of ['origin','content-type','cookie'])if(req.headers[key])headers.set(key,req.headers[key])
 const ip=process.env.RENDER?req.headers['x-forwarded-for']?.split(',').at(-1).trim():null
 headers.set('x-client-ip',ip||req.socket.remoteAddress)
 const request=new Request(url,{method:'POST',headers,body:Buffer.concat(chunks)})
 const response=await (url.pathname==='/auth'?auth:api)(request,db)
 res.writeHead(response.status,Object.fromEntries(response.headers))
 res.end(await response.text())
 }catch(e){
 console.error('Request failed',e.name,e.code)
 res.writeHead(500,{'Content-Type':'application/json'})
 res.end(JSON.stringify({error:'Не удалось выполнить запрос. Попробуй ещё раз.'}))
 }
}).listen(port,prod?'0.0.0.0':'127.0.0.1',()=>console.log('SkillSwap listening on '+port))
