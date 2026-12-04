import {test} from 'node:test';
import assert from 'node:assert/strict';
import {plotPoints} from '../src/pressure.ts';
const point=(i,pressure=i)=>({id:String(i),recorded:new Date(Date.UTC(2026,11,4,12,0,i)).toISOString(),runId:1,pressureMmHg:pressure,targetMmHg:200,phase:'running'});
test('short pressure recordings keep every original point and timestamp',()=>{
 const rows=[point(2),point(0),point(1)];const result=plotPoints(rows);assert.deepEqual(result,[rows[1],rows[2],rows[0]]);assert.equal(result[0],rows[1]);assert.deepEqual(plotPoints([]),[]);
});
test('long recordings keep endpoints and pressure extrema without fabricating samples',()=>{
 const rows=Array.from({length:5000},(_,i)=>point(i,200));rows[2583]=point(2583,299);rows[1800]=point(1800,25);const result=plotPoints(rows);
 assert.ok(result.length<=600);assert.equal(result[0].id,'0');assert.equal(result.at(-1).id,'4999');assert.ok(result.some(p=>p.id==='2583'));assert.ok(result.some(p=>p.id==='1800'));assert.ok(result.every(p=>rows.includes(p)));assert.equal(rows.length,5000);
});
