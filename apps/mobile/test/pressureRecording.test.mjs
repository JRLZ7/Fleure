import {test} from 'node:test';
import assert from 'node:assert/strict';
import {shouldRecordPressure} from '../src/pressureRecording.ts';
const t={pressureMmHg:150,runId:1,phase:'running',frameCounter:10};
const prev={frame:9,run:1,phase:'running',at:0};
test('records fresh pressure at one-second intervals and preserves phase changes',()=>{
 assert.equal(shouldRecordPressure(null,t,0),true);
 assert.equal(shouldRecordPressure(prev,t,500),false);
 assert.equal(shouldRecordPressure(prev,t,1000),true);
 assert.equal(shouldRecordPressure(prev,{...t,phase:'completed'},500),true);
 assert.equal(shouldRecordPressure(prev,{...t,runId:2},500),true);
});
test('does not invent a fresh sample from repeated frames or invalid pressure',()=>{
 assert.equal(shouldRecordPressure({...prev,frame:10},t,2000),false);
 assert.equal(shouldRecordPressure(null,{...t,pressureMmHg:null},0),false);
 assert.equal(shouldRecordPressure(null,{...t,pressureMmHg:NaN},0),false);
 assert.equal(shouldRecordPressure(null,{...t,pressureMmHg:0},0),true);
});
