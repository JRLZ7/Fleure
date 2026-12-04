import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readApiResponse, ApiResponseError} from '../src/apiResponse.ts';
test('reads JSON success, empty acknowledgement and no-content responses',async()=>{
 assert.deepEqual(await readApiResponse(Response.json({id:'session'})),{id:'session'});
 assert.equal(await readApiResponse(new Response(null,{status:204})),null);
 assert.equal(await readApiResponse(new Response('',{status:200})),null);
});
test('HTML missing-route errors retain status and never leak a JSON parse error',async()=>{
 await assert.rejects(readApiResponse(new Response('<html>Cannot POST /samples</html>',{status:404})),e=>e instanceof ApiResponseError&&e.status===404&&e.message.includes('server may need updating'));
});
test('preserves server JSON errors and handles proxy errors or malformed success',async()=>{
 await assert.rejects(readApiResponse(Response.json({error:'Invalid credentials'},{status:401})),/Invalid credentials/);
 await assert.rejects(readApiResponse(new Response('<html>Bad gateway</html>',{status:502})),/server is unavailable/);
 await assert.rejects(readApiResponse(new Response('<html>unexpected</html>')),/unexpected response/);
});
