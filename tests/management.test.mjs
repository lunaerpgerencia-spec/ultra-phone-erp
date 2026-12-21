import assert from 'node:assert/strict';
import {allocate,businessFor,sectorResults,stockInsights,collectionForecast,supplierHistory,parseIntake,validDate} from '../lib/management.ts';
const devices=[
{id:'a',brand:'Apple',model:'iPhone 14',status:'Vendido',purchase_cents:900,created_at:'2026-11-01'},
{id:'b',brand:'Outra',model:'Batom',status:'Disponível',purchase_cents:100,created_at:'2026-11-01',specs:{stock_section:'Produtos sem IMEI',retail_category:'Maquiagem',expiry_date:'2026-12-25'}},
{id:'c',brand:'Outra',model:'Jarra',status:'Disponível',purchase_cents:200,repair_cents:50,created_at:'2026-12-20',specs:{stock_section:'Artigos de casa'}},
];
assert.deepEqual(allocate(101,[1,1,1]),[34,33,34]);assert.equal(allocate(99,[0,0]).reduce((a,b)=>a+b),99);
assert.equal(businessFor(devices[0]),'Ultra Phone');assert.equal(businessFor(devices[1]),'Luna');assert.equal(businessFor(devices[2]),'Utilidades');assert.equal(businessFor(undefined),'Não classificado');
const range={start:'2026-12-01',end:'2026-12-21'};
const data={devices,sales:[{id:'x',status:'Ativa',total_cents:1000,created_at:'2026-12-21',customer_id:'u'},{id:'cancel',status:'Cancelada',total_cents:9999,created_at:'2026-12-21'}],sale_items:[{id:'l1',sale_id:'x',device_id:'a',price_cents:700,cost_cents:400},{id:'l2',sale_id:'x',device_id:'b',price_cents:500,cost_cents:100}],retail_payments:[{sale_id:'x',gross_cents:1000,net_cents:960}],work_expenses:[{sale_id:'x',expense_date:'2026-12-21',amount_cents:20},{expense_date:'2026-12-21',amount_cents:30},{sale_id:'other',expense_date:'2026-12-21',amount_cents:10}],customers:[{id:'u',name:'Cliente'}],installments:[{id:'p',sale_id:'x',amount_cents:200,due_date:'2026-12-21'},{id:'q',sale_id:'x',amount_cents:300,due_date:'2026-12-20'},{id:'f',sale_id:'x',amount_cents:200,due_date:'2027-01-01'}],receipts:[{installment_id:'p',amount_cents:50}],purchases:[{seller:'Fornecedor',created_at:'2026-12-15',amount_cents:100,paid:false}]};
const result=sectorResults(data,range);assert.equal(result.sectors.reduce((n,s)=>n+s.sold,0),1000);assert.equal(result.sectors.reduce((n,s)=>n+s.fees,0),40);assert.equal(result.totalProfit,400);assert.equal(result.generalExpenses,40);assert.equal(result.sectors.find(s=>s.name==='Utilidades').stock,250);
const stock=stockInsights(devices,'2026-12-21');assert.equal(stock.find(s=>s.model==='Batom').oldCount,1);assert.equal(stock.find(s=>s.model==='Batom').expirySoon,1);assert.equal(stock.find(s=>s.model==='iPhone 14').quantity,0);
assert.deepEqual(collectionForecast(data,'2026-12-21'),{today:150,overdue:300,next30:200,total:650,customers:1});
assert.equal(supplierHistory(data,range)[0].pending,100);assert.equal(validDate('2026-02-30'),false);
assert.deepEqual(parseIntake('Cadastre 12 batons, custo de 7 e venda de 10'),{quantity:'12',model:'batons',purchase:'7.00',price:'10.00',credit_price:'10.00',book_price:'10.00'});assert.equal(parseIntake('Cadastre 100 batons, custo de 7 e venda de 10'),null);
console.log('management: ok');
