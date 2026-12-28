import assert from 'node:assert/strict';
import {groupCustomerSales,selectedCustomerSale,customerSaleMatches,customerSaleKey,saleProducts} from '../lib/customer-sales.ts';
const sales=[
 {id:'watch',customer_id:'erick',number:101,created_at:'2026-12-01',status:'Ativa'},
 {id:'drone',customer_id:'erick',number:102,created_at:'2026-12-02',status:'Ativa'},
 {id:'other',customer_id:'other-erick',number:103,created_at:'2026-12-03',status:'Ativa'},
 {id:'guest1',customer_id:null,number:104,created_at:'2026-12-03'},
 {id:'guest2',customer_id:null,number:105,created_at:'2026-12-04'}
];
const data={sales,customers:[{id:'erick',name:'Erick',phone:'21911111111'},{id:'other-erick',name:'Erick',phone:'21922222222'}],sale_items:[{sale_id:'watch',label:'Relógio K13'},{sale_id:'drone',label:'Drone'},{sale_id:'other',label:'Celular'}]};
const groups=groupCustomerSales(data,sales);
assert.equal(groups.length,4);
assert.deepEqual(groups.find(g=>g.key==='customer:erick').sales.map(s=>s.id),['drone','watch']);
assert.equal(groups.find(g=>g.key==='customer:other-erick').sales.length,1);
assert.notEqual(customerSaleKey(sales[3]),customerSaleKey(sales[4]));
assert.equal(selectedCustomerSale(data,sales,'watch').id,'watch');
assert.equal(selectedCustomerSale(data,sales.filter(s=>s.customer_id==='erick'),'missing').id,'drone');
assert.equal(selectedCustomerSale(data,[],'watch'),undefined);
assert.equal(customerSaleMatches(data,sales[0],'relogio'),true);
assert.equal(customerSaleMatches(data,sales[1],'relogio'),false);
assert.equal(customerSaleMatches(data,sales[0],'ERICK'),true);
assert.equal(saleProducts(data,sales[1]),'Drone');
assert.equal(groupCustomerSales(data,[sales[0]]).length,1);
assert.equal(sales.length,5);
console.log('Customer sale grouping tests passed');
