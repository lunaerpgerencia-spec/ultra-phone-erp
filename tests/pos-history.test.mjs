import assert from 'node:assert/strict';
import {posSales,posSaleDay} from '../lib/pos-history.ts';
const rows=[
 {id:'yesterday',created_at:'2026-12-11T02:59:59Z',sale_location:'Rua'},
 {id:'today-street',created_at:'2026-12-11T03:00:00Z',sale_location:'Rua'},
 {id:'today-store',created_at:'2026-12-11T18:00:00Z',sale_location:'Loja'},
 {id:'unknown',created_at:'2026-12-11T19:00:00Z',sale_location:null}
];
const ids=rows=>rows.map(r=>r.id);
assert.equal(posSaleDay(rows[0].created_at),'2026-12-10');
assert.deepEqual(ids(posSales(rows,'2026-12-11',false)),['unknown','today-store','today-street']);
assert.deepEqual(ids(posSales(rows,'2026-12-11',false,'Rua')),['today-street']);
assert.deepEqual(ids(posSales(rows,'2026-12-11',true,'Rua')),['today-street','yesterday']);
assert.deepEqual(ids(posSales(rows,'2026-12-11',true,'Todos','2026-12-10')),['yesterday']);
assert.deepEqual(ids(posSales(rows,'2026-12-12',false)),[]);
console.log('PASS PDV: today in Brazil, history, date/location, historic unknown sales.');
