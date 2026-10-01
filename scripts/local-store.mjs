import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
export function database(path=':memory:'){
 const db=new DatabaseSync(path);db.exec('CREATE TABLE IF NOT EXISTS _local_migrations (name TEXT PRIMARY KEY)');
 for(const file of fs.readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort()){if(!db.prepare('SELECT name FROM _local_migrations WHERE name=?').get(file)){db.exec(fs.readFileSync('drizzle/'+file,'utf8'));db.prepare('INSERT INTO _local_migrations VALUES (?)').run(file)}}
 const prepare=sql=>{const wrap=params=>({bind:(...p)=>wrap(p),first:async()=>db.prepare(sql).get(...params)||null,all:async()=>({results:db.prepare(sql).all(...params)}),run:async()=>({meta:db.prepare(sql).run(...params)})});return wrap([])};
 return {prepare,async batch(statements){db.exec('BEGIN');try{const out=[];for(const s of statements)out.push(await s.run());db.exec('COMMIT');return out}catch(e){db.exec('ROLLBACK');throw e}},close:()=>db.close()};
}
export function bucket(path){fs.mkdirSync(path,{recursive:true});const filename=k=>path+'/'+Buffer.from(k).toString('hex');return {async put(k,v){fs.writeFileSync(filename(k),v)},async get(k){try{return {body:fs.readFileSync(filename(k))}}catch{return null}},async delete(k){fs.rmSync(filename(k),{force:true})}}}
