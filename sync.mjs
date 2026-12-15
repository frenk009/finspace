import fs from 'node:fs'
import {gzipSync} from 'node:zlib'
import {setTimeout as delay} from 'node:timers/promises'

const date = offset => new Date(Date.now()+offset*86400000).toLocaleDateString('sv-SE',{timeZone:'Europe/Moscow'})
const snapshot = {updated:date(0),start:date(-7),end:date(55),groups:{}}
async function request(path){
 for(let attempt=1;attempt<=3;attempt++){
  try{
   const response=await fetch('https://ruz.fa.ru/api/'+path,{signal:AbortSignal.timeout(25000)})
   const rows=await response.json()
   if(!response.ok||!Array.isArray(rows))throw Error('Unexpected schedule response')
   return rows
  }catch(error){
   if(attempt===3)throw error
   await delay(2500*attempt)
  }
 }
}
const groups=(await request('dictionary/groups')).filter(g=>g.facultyOid===6&&g.kind===0)
if(groups.length<50)throw Error('Incomplete directory')
for(const group of groups.sort((a,b)=>a.name.localeCompare(b.name,'ru'))){
 const rows=await request('schedule/group/'+group.groupOid+'?start='+snapshot.start+'&finish='+snapshot.end+'&lng=1')
 snapshot.groups[group.name]={course:group.course,rows:rows.map(r=>[
  r.date,r.beginLesson,r.endLesson,r.discipline,r.auditorium,
  [r.kindOfWork,r.subGroup,r.group!==group.name&&r.group].filter(Boolean).join(' · ')
 ])}
 await delay(280)
}
const count=Object.values(snapshot.groups).reduce((sum,g)=>sum+g.rows.length,0)
if(!count)throw Error('No lessons')
const packed=gzipSync(JSON.stringify(snapshot)).toString('base64')
fs.writeFileSync('schedule.txt',packed)
console.log(snapshot.start,snapshot.end,groups.length,count,packed.length)
