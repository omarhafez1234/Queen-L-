'use strict'
// All book values are integer piastres. Product and cart money is displayed in EGP.
const assert=(v,msg='راجعي البيانات المدخلة')=>{if(!v)throw Error(msg)}
const label=s=>typeof s==='string'&&s.trim()&&s.length<=300&&!/[<>]/.test(s)
const int=n=>Number.isSafeInteger(n)&&n>=0&&n<=1e7
const amount=n=>{
 const x=Math.round(n*100)
 assert(typeof n==='number'&&n>=0&&n<=1e9&&Math.abs(n*100-x)<.0001,'المبلغ غير صالح')
 return x
}
const unit=p=>p.item[2]*(100-(p.discount||0))
const accounts=[
 ['1000','الخزينة','أصول'],['1010','البنك','أصول'],['1100','العملاء','أصول'],['1200','المخزون','أصول'],
 ['2000','الموردون','التزامات'],['3000','رأس المال والأرصدة الافتتاحية','حقوق ملكية'],
 ['4000','المبيعات','إيرادات'],['4010','إيراد الشحن','إيرادات'],['5000','تكلفة المبيعات','مصروفات'],
 ['5100','مصروفات التشغيل','مصروفات'],['5200','فروق الجرد','مصروفات']]
function init(state){
 if(state.books)return
 const b=state.books={locations:['المخزن الرئيسي'],bins:[],moves:[],bills:[],entries:[],accounts:structuredClone(accounts),vendors:[]}
 state.store.products.forEach((p,i)=>p?.sizes.forEach(v=>bin(b,0,i,v.size).qty=v.stock))
}
function bin(b,w,i,size){
 let row=b.bins.find(x=>x.w===w&&x.i===i&&x.size===size)
 if(!row){row={w,i,size,qty:0,value:0};b.bins.push(row)}
 return row
}
function entry(b,dr,cr,cents,note,ref=''){
 if(!cents)return
 assert(Number.isSafeInteger(cents)&&cents>0&&dr!==cr&&[dr,cr].every(code=>b.accounts.some(a=>a[0]===code)),'القيد غير صحيح')
 b.entries.push({id:b.entries.length+1,date:Date.now(),dr,cr,cents,note,ref})
}
function move(state,w,i,size,delta,cost,note){
 const b=state.books,p=state.store.products[i],v=p?.sizes.find(x=>x.size===size)
 assert(v&&int(w)&&b.locations[w]&&int(i)&&int(Math.abs(delta)),'اختاري مخزنًا ومنتجًا ومقاسًا صحيحًا')
 const row=bin(b,w,i,size)
 assert(int(row.qty+delta)&&int(v.stock+delta),'كمية المخزن لا تكفي')
 if(delta<0)cost=delta===-row.qty?-row.value:-Math.round(row.value*(-delta/row.qty))
 assert(Number.isSafeInteger(row.value+cost)&&row.value+cost>=0,'تكلفة المخزون غير صحيحة')
 row.qty+=delta;row.value+=cost;v.stock+=delta
 b.moves.push({date:Date.now(),w,i,sku:p.sku,size,delta,cost,note,balance:row.qty})
 return cost
}
function reconcile(state,s){
 const b=state.books
 for(const row of b.bins){
  if(row.qty)assert(s.products[row.i]?.sizes.some(x=>x.size===row.size),'صفّري رصيد المقاس بالجرد قبل حذفه أو تغيير اسمه')
 }
 s.products.forEach((p,i)=>p?.sizes.forEach(v=>{
  const desired=v.stock
  const old=state.store.products[i]?.sizes.find(x=>x.size===v.size)?.stock||0
  if(desired===old)return
  const row=bin(b,0,i,v.size),diff=desired-old
  assert(diff>=0||row.qty>=-diff,'استخدمي شاشة المخازن لتعديل أرصدة الفروع')
  const cost=diff>0&&row.qty?Math.round(row.value*(diff/row.qty)):0
  v.stock=old
  const shadow={books:b,store:s}
  const change=move(shadow,0,i,v.size,diff,cost,'تعديل من بطاقة المنتج')
  entry(b,change>0?'1200':'5200',change>0?'5200':'1200',Math.abs(change),'تسوية كمية '+p.sku)
 }))
}
function reserve(state,cart,id){
 assert(Array.isArray(cart)&&cart.length&&cart.length<=200)
 return cart.map(({i,size,qty})=>{
  const p=state.store.products[i]
  assert(int(i)&&p?.active&&!p.soldOut&&int(qty)&&qty&&p.sizes.find(x=>x.size===size)?.stock>=qty,'الكمية غير متاحة')
  let left=qty
  const lots=[]
  for(let w=0;w<state.books.locations.length&&left;w++){
   const n=Math.min(left,bin(state.books,w,i,size).qty)
   if(n){const cost=-move(state,w,i,size,-n,0,'حجز طلب '+id);lots.push({w,qty:n,cost});left-=n}
  }
  assert(!left,'المخزون غير كافٍ')
  return {i,size,qty,sku:p.sku,name:p.item[1],price:unit(p)/100,base:p.item[2],discount:p.discount||0,lots}
 })
}
function finalize(state,o,status){
 const b=state.books,ref='SO-'+o.id
 if(status===4&&!o.legacy){
  for(const l of o.cart)for(const lot of l.lots||[{qty:l.qty,w:0,cost:0}])
   move(state,lot.w,l.i,l.size,lot.qty,lot.cost,'إلغاء '+ref)
 }
 if(status===3&&o.total!=null){
  const cents=amount(o.total),shipping=amount(o.shipping||0)
  const cost=o.cart.flatMap(x=>x.lots||[]).reduce((a,l)=>a+l.cost,0)
  entry(b,'1100','4000',cents-shipping,'تسليم طلب',ref)
  entry(b,'1100','4010',shipping,'شحن',ref)
  entry(b,'5000','1200',cost,'تكلفة البضاعة',ref)
  o.receivable=cents
 }
}
function transact(state,d){
 const b=state.books,kind=d.kind
 const text=s=>{assert(label(s),'أدخلي اسمًا أو بيانًا صحيحًا');return s.trim()}
 const pay=d.bank?'1010':'1000'
 if(kind==='warehouse'||kind==='vendor'){
  const list=kind==='warehouse'?b.locations:b.vendors
  const name=text(d.name)
  assert(!list.includes(name),'الاسم موجود بالفعل');list.push(name)
 }else if(kind==='transfer'){
  assert(int(d.qty)&&d.qty&&d.w!==d.to,'اختاري مخزنين مختلفين وكمية موجبة')
  const note='تحويل '+b.locations[d.w]+' ← '+b.locations[d.to]
  const cost=-move(state,d.w,d.i,d.size,-d.qty,0,note)
  move(state,d.to,d.i,d.size,d.qty,cost,note)
 }else if(kind==='count'){
  assert(int(d.qty),'كمية غير صالحة')
  const row=bin(b,d.w,d.i,d.size),previous=row.value
  const change=amount(d.cost)*d.qty-previous,note=text(d.note)
  const delta=d.qty-row.qty
  if(delta<0)move(state,d.w,d.i,d.size,delta,0,note)
  if(delta>=0||row.value!==previous+change)move(state,d.w,d.i,d.size,Math.max(0,delta),previous+change-row.value,note)
  const other=previous===0&&change>0?'3000':'5200'
  entry(b,change>0?'1200':other,change>0?other:'1200',Math.abs(change),note,state.store.products[d.i].sku)
 }else if(kind==='purchase'){
  const vendor=b.vendors[d.vendor],number=text(d.number)
  assert(int(d.vendor)&&vendor&&int(d.w)&&b.locations[d.w]&&Array.isArray(d.lines)&&d.lines.length&&d.lines.length<=200,'حددي المورد والمخزن والأصناف')
  assert(!b.bills.some(x=>x.number===number&&x.vendor===vendor),'رقم الفاتورة مسجل لهذا المورد')
  const ref='PO-'+(b.bills.length+1)
  let total=0
  const lines=d.lines.map(({i,size,qty,cost})=>{
   const value=amount(cost)
   assert(int(qty)&&qty&&value,'أدخلي الكمية والتكلفة')
   total+=qty*value
   move(state,d.w,i,size,qty,qty*value,ref+' · '+vendor)
   return {i,sku:state.store.products[i].sku,size,qty,cost:value}
  })
  const paid=amount(d.paid)
  assert(paid<=total&&total<=1e11,'المبلغ المدفوع أكبر من الإجمالي أو الفاتورة تتجاوز الحد')
  entry(b,'1200','2000',total,vendor,ref)
  entry(b,'2000',pay,paid,'سداد '+vendor,ref)
  b.bills.push({ref,number,vendor,w:d.w,lines,total,paid,date:Date.now()})
 }else if(kind==='purchaseReturn'){
  const bill=b.bills.find(x=>x.ref===d.ref)
  assert(bill&&!bill.returned,'الفاتورة مرتجعة بالفعل')
  const ref='RT-'+bill.ref
  let cost=0
  for(const line of bill.lines)
   cost-=move(state,bill.w,line.i,line.size,-line.qty,0,ref)
  entry(b,'2000','1200',bill.total,'مرتجع شراء '+bill.vendor,ref)
  entry(b,pay,'2000',bill.paid,'استرداد من المورد',ref)
  const diff=cost-bill.total
  entry(b,diff>0?'5200':'1200',diff>0?'1200':'5200',Math.abs(diff),'فرق تكلفة مرتجع شراء',ref)
  bill.returned=Date.now()
 }else if(kind==='saleReturn'){
  const o=state.orders.find(x=>x.id===d.id)
  assert(o&&o.status===3&&o.receivable!=null&&!o.returned,'لا يمكن إرجاع هذا الطلب')
  const ref='RT-SO-'+o.id,shipping=amount(o.shipping||0),total=amount(o.total)
  let costs=0
  for(const l of o.cart){
   for(const lot of l.lots||[{w:0,qty:l.qty,cost:0}]){
    move(state,lot.w,l.i,l.size,lot.qty,lot.cost,ref)
    costs+=lot.cost
   }
  }
  entry(b,'4000','1100',total-shipping,'مرتجع مبيعات',ref)
  entry(b,'4010','1100',shipping,'رد الشحن',ref)
  entry(b,'1100',pay,total-o.receivable,'رد التحصيل للعميل',ref)
  entry(b,'1200','5000',costs,'استرجاع البضاعة',ref)
  o.receivable=0;o.returned=Date.now();o.status=5
 }else if(kind==='payment'){
  const bill=b.bills.find(x=>x.ref===d.ref),c=amount(d.sum)
  assert(bill&&!bill.returned&&c&&bill.paid+c<=bill.total,'راجعي المبلغ المتبقي')
  bill.paid+=c;entry(b,'2000',pay,c,'سداد '+bill.vendor,bill.ref)
 }else if(kind==='receipt'){
  const o=state.orders.find(x=>x.id===d.id),c=amount(d.sum)
  assert(c&&o&&o.status===3&&o.receivable>=c,'راجعي المبلغ المستحق')
  o.receivable-=c;entry(b,pay,'1100',c,'تحصيل طلب','SO-'+o.id)
 }else if(kind==='account'){
  assert(/^\d{4,8}$/.test(d.code)&&!b.accounts.some(a=>a[0]===d.code)&&accounts.some(a=>a[2]===d.type),'اختاري كودًا فريدًا من ٤ إلى ٨ أرقام ونوع الحساب')
  b.accounts.push([d.code,text(d.name),d.type])
 }else if(kind==='journal'){
  assert(![d.dr,d.cr].some(x=>['1200','1100','2000'].includes(x)),'استخدمي الحركات المرتبطة بالمخزون والعملاء والموردين')
  const cents=amount(d.sum);assert(cents,'القيمة مطلوبة')
  entry(b,d.dr,d.cr,cents,text(d.note),'JV')
 }else if(kind==='reverse'){
  const e=b.entries.find(e=>e.id===d.id&&e.ref==='JV')
  assert(e&&!e.reversed,'القيد غير قابل للعكس')
  e.reversed=true;entry(b,e.cr,e.dr,e.cents,'عكس قيد '+e.id,'REV')
 }else assert(false)
}
module.exports={init,reconcile,reserve,finalize,transact,unit}

