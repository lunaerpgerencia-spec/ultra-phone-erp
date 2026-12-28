import assert from 'node:assert/strict';
import {canIssuePromissory,openNotes,notePDF} from '../lib/promissory.ts';
const sale={id:'s1',status:'Ativa',payment_method:'Carnê',number:1};
const data={installments:[{id:'p1',sale_id:'s1',number:1,amount_cents:10000,due_date:'2027-01-10'},{id:'p2',sale_id:'s1',number:2,amount_cents:10000,due_date:'2027-02-10'},{id:'p3',sale_id:'s1',number:3,amount_cents:10000,canceled:true},{id:'other',sale_id:'s2',number:1,amount_cents:10000}],receipts:[{installment_id:'p1',amount_cents:2500},{installment_id:'p2',amount_cents:10000}]};
assert.equal(canIssuePromissory(sale),true);
assert.deepEqual(openNotes(data,sale).map(n=>[n.id,n.balance]),[['p1',7500]]);
assert.equal(notePDF(sale,openNotes(data,sale),{},'ULTRA PHONE').type,'application/pdf');
for(const method of ['PIX','Dinheiro','Débito','Crédito','Boleto','',null,undefined]){
 const other={...sale,payment_method:method};
 assert.equal(canIssuePromissory(other),false);
 assert.deepEqual(openNotes(data,other),[]);
 assert.throws(()=>notePDF(other,openNotes(data,sale),{},'ULTRA PHONE'),/carnê/);
}
assert.equal(canIssuePromissory({...sale,status:'Cancelada'}),false);
assert.deepEqual(openNotes(data,{...sale,status:'Cancelada'}),[]);
console.log('Filtro de promissórias: OK');
