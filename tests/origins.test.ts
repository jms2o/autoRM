import test from 'node:test';
import assert from 'node:assert/strict';
import {allowedOrigins,temporaryHostingOrigin} from '../server/origins';
test('production permits the explicit temporary deployment and normalized configured origin, rejecting lookalikes and local origins',()=>{
 const origins=allowedOrigins(true,' https://configured.example/ ');assert.ok(origins.has(temporaryHostingOrigin));assert.ok(origins.has('https://configured.example'));for(const origin of ['null','',temporaryHostingOrigin+'.evil.example','http://stately-beige-shark-17.hostingersite.com','http://localhost:5173'])assert.equal(origins.has(origin),false);
 assert.ok(allowedOrigins(false).has('http://127.0.0.1:5173'));assert.equal(allowedOrigins(true,'not-a-url').size,1);
});
