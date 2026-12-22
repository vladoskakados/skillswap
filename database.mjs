export async function connect(client){
 for(const ddl of [
 'CREATE TABLE IF NOT EXISTS accounts(login text primary key,uid text unique not null,salt text not null,digest text not null)',
 'CREATE TABLE IF NOT EXISTS sessions(token text primary key,uid text not null references accounts(uid),expires bigint not null)',
 'CREATE TABLE IF NOT EXISTS limits(bucket text primary key,hits integer not null,expires bigint not null)',
 'CREATE TABLE IF NOT EXISTS school(id integer primary key,rev integer not null,data text not null)',
 'CREATE TABLE IF NOT EXISTS messages(id serial primary key,room text not null,sender text not null,body text not null,time bigint not null)',
 'CREATE INDEX IF NOT EXISTS messages_by_room ON messages(room,id)'
 ]) await client.query(ddl)
 return {prepare(sql){
   let i=0
   const query=sql.replace(/\?/g,()=>'$'+(++i))
   function bind(...params){
     const exec=()=>client.query(query,params)
     return {
       first:async()=> (await exec()).rows[0],
       all:async()=>({results:(await exec()).rows.map(m=>({...m,time:Number(m.time)}))}),
       run:async()=>{const r=await exec();return {meta:{changes:r.rowCount??r.affectedRows}}}
     }
   }
   return {bind,first:bind().first}
 }}
}
