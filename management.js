// Additional tabs share the admin save bar for storefront changes.
// Inventory and ledger actions commit individually against the current revision.
let books,billDraft=[],reportStart='',reportEnd=''
const moreTabs=['القوائم والفئات','الخصومات','الأقسام والفوتر','المخازن','المشتريات والموردون','الحسابات','التقارير المالية']
const namedSections={hero:'البانر',racks:'الشماعات',story:'التنسيقات',collectionStrip:'شريط المنتجات',reviews:'الآراء',help:'الأسئلة',newsletter:'النشرة'}
const captionKeys={homeNav:'الرئيسية',contactNav:'تواصل معنا',storyNav:'التنسيقات',priceLink:'أفضل سعر',allLink:'كل المنتجات',reviewsLink:'الآراء',rackTitle:'عنوان الشماعات',collectionTitle:'شريط المنتجات',reviewTitle:'عنوان الآراء',newsTitle:'عنوان الاشتراك',newsText:'نص الاشتراك',careTitle:'المساعدة',signup:'زر الاشتراك',collectionsTitle:'المجموعات',bestPrice:'عنوان شمّاعة الأسعار',bestSeller:'عنوان شمّاعة المبيعات'}
function managementInit(state){
 books=state.books
 store.groups??=[];store.blocks??=[];store.links??=[];store.hiddenSections??=[];store.captions??={}
 for(const key of Object.keys(captionKeys))store.captions[key]??=['','']
 for(const p of store.products)if(p){p.discount??=0;p.soldOut??=false;p.gallery??=[]}
}
function changeList(type,i,delta){
 const list=store[type]
 if(delta===0){if(!confirm('حذف العنصر عند الحفظ؟'))return;list.splice(i,1)}
 else if(i+delta>=0&&i+delta<list.length)list.splice(i+delta,0,list.splice(i,1)[0])
 mark();render()
}
function addList(type){
 const base={title:['',''],active:true}
 store[type].push({...base,...(type==='links'?{url:'#new'}:type==='groups'?{ids:[]}:{ids:[],copy:['',''],image:''})})
 mark();render()
 page.querySelectorAll('[data-record]').forEach(x=>{if(x.dataset.record===type+(store[type].length-1))x.scrollIntoView({block:'center'})})
}
function picker(type,index,selected){
 return '<div class="picks">'+products().map(([i,name])=>`<label><input type="checkbox" value="${i}" ${selected.includes(i)?'checked':''} onchange="pickMember(this,'${type}',${index})"><img src="/${store.products[i].image}" alt=""><span>${esc(name)}<small>${money(store.products[i].item[2])} · ${store.products[i].discount}% خصم</small></span></label>`).join('')+'</div>'
}
function pickMember(el,type,index){
 if(type==='discount')return
 const g=store[type][index]
 g.ids=el.checked?[...g.ids,+el.value]:g.ids.filter(x=>x!==+el.value)
 mark()
}
function records(type,title){
 return section(title,btn('إضافة +',"addList('"+type+"')")+store[type].map((g,i)=>{
 const tools=[['↑',-1],['↓',1],['حذف',0]].map(([name,n])=>btn(name,"changeList('"+type+"',"+i+","+n+")")).join('')
 const extra=type==='blocks'?pair(g.copy,0,'نص القسم','area')+(g.image?upload(g,'image','صورة القسم')+btn('إزالة الصورة','store.blocks['+i+'].image=String();mark();render()'):upload(g,'image','صورة اختيارية').replace(/<img[^>]*>/,'')):''
 return `<div class="record" data-record="${type}${i}"><div class="bar">${field(g,'active','إظهار','checkbox')}<div class="actions">${tools}</div></div>${pair(g.title,0,'العنوان')}${extra}${type==='links'?field(g,'url','الرابط'):picker(type,i,g.ids)}</div>`
 }).join(''))
}
function groupsView(){
 return section('فئات المنتجات','<p>تظهر تصنيفات المنتجات تلقائيًا. لإضافة مجموعة مثل «العيد» اختاري منتجات من أي تصنيف. تظهر القوائم المنشورة في شريط أعلى الصفحة وفي فلاتر المتجر.</p>')+records('groups','قوائم المنتجات')
}
function salesView(){
 return section('خصم على منتج أو مجموعة','<p>اختاري المنتجات ثم حددي نسبة صحيحة من ٠ إلى ١٠٠. النسبة الجديدة تحل محل السابقة. اختاري صفر لإلغاء الخصم.</p><div class="actions"><input id="rate" type="number" min="0" max="100" placeholder="نسبة الخصم %">'+btn('تحديد الكل',"page.querySelectorAll('.picks input').forEach(x=>x.checked=true)")+btn('تطبيق النسبة','applyDiscount()')+'</div>'+picker('discount',0,[]))+
 section('الأسعار بعد الخصم',products().map(([i,name])=>{
 const p=store.products[i]
 return '<div class="row"><b>'+esc(name)+'</b><span>'+money(p.item[2])+' · '+p.discount+'%</span><b>'+money(p.item[2]*(100-p.discount)/100)+'</b></div>'
 }).join(''))
}
function applyDiscount(){
 const n=$('#rate').valueAsNumber,ids=[...page.querySelectorAll('.picks input:checked')]
 if(!ids.length||!Number.isInteger(n)||n<0||n>100)return note('اختاري منتجًا ونسبة من ٠ إلى ١٠٠')
 ids.forEach(el=>store.products[+el.value].discount=n)
 mark();render();note('راجعي الأسعار ثم احفظي التغييرات')
}
function contentView(){
 return section('عرض أقسام المتجر',grid(Object.entries(namedSections).map(([k,title])=>`<label><input type="checkbox" ${store.hiddenSections.includes(k)?'':'checked'} onchange="toggleSection('${k}',this.checked)">${title}</label>`).join(''))+'<p>لعرض التنسيقات يلزم اختيار قطعتين ظاهرتين وتفعيل القسم من الصفحة الرئيسية.</p>')+
 records('blocks','أقسام إضافية قبل الأسئلة')+section('وجهات الروابط','<p>استخدمي رابطًا يبدأ بـ https:// أو tel: أو mailto: أو وجهة داخلية مثل #new أو #racks أو #help أو #newsletter.</p>')+
 records('links','روابط الفوتر')+section('نصوص إضافية','<p>اتركي الحقل فارغًا لاستعادة النص الأساسي.</p>'+Object.entries(captionKeys).map(([k,title])=>pair(store.captions[k],0,title)).join(''))
}
function toggleSection(k,on){store.hiddenSections=store.hiddenSections.filter(v=>v!==k);if(!on)store.hiddenSections.push(k);mark()}
function galleryFields(p){
 return field(p,'soldOut','إيقاف البيع وإظهار Sold Out حتى لو فيه رصيد','checkbox')+field(p,'discount','نسبة الخصم %','number')+p.gallery.map((src,i)=>upload(p.gallery,i,'صورة إضافية')+btn('حذف الصورة','store.products[edit].gallery.splice('+i+',1);mark();render()')).join('')+upload(p.gallery,p.gallery.length,'إضافة صورة للمعرض').replace(/<img[^>]*>/,'')
}
const cash=c=>money(c/100)
const opts=list=>list.map(([id,name])=>`<option value="${esc(id)}">${esc(name)}</option>`).join('')
const select=(name,title,list)=>`<label>${title}<select name="${name}" required>${opts(list)}</select></label>`
const input=(name,title,type='text',init='')=>`<label>${title}<input required name="${name}" value="${esc(init)}" type="${type}" ${type==='number'?'min="0" step="0.01"':''}></label>`
const place=(name='w',title='المخزن')=>select(name,title,books.locations.map((v,i)=>[i,v]))
const payMethod=()=>select('bank','طريقة الدفع',[['0','الخزينة'],['1','البنك']])
const variant=()=>select('variant','المنتج والمقاس',products().flatMap(([i,name])=>store.products[i].sizes.map((v,k)=>[i+':'+k,name+' · '+v.size])))
const action=(kind,content,submit)=>`<form class="operation" data-kind="${kind}"><div class="grid">${content}</div><button class="primary">${submit}</button></form>`
function table(labels,rows){
 return rows.length?'<div class="scrollTable"><table><thead><tr>'+labels.map(l=>'<th>'+l+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(cell=>'<td>'+esc(cell)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':'<p>لا توجد حركات مسجلة.</p>'
}
function inventoryView(){
 const stock=books.bins.filter(x=>x.qty&&store.products[x.i]).map(x=>[books.locations[x.w],store.products[x.i].item[1],x.size,x.qty,cash(Math.round(x.value/x.qty)),cash(x.value)])
 return section('أرصدة المخازن','<p>الكميات المتاحة لا تشمل الحجوزات. يبدأ حجز الطلب من المخزن الرئيسي ثم الفروع. تكلفة الصرف بحسب متوسط تكلفة المقاس داخل المخزن.</p>'+table(['المخزن','المنتج','المقاس','المتاح','تكلفة الوحدة','القيمة'],stock))+
 grid(section('إضافة مخزن',action('warehouse',input('name','اسم المخزن'),'إضافة'))+
 section('نقل بين المخازن',action('transfer',place('w','من')+place('to','إلى')+variant()+input('qty','الكمية','number'),'نقل الكمية')))+
 section('جرد وتقييم الرصيد','<p>أدخلي كامل الرصيد المتاح بعد الجرد وتكلفة الوحدة بالجنيه. التقييم يستبدل قيمة الرصيد السابق لهذا المقاس فقط. راجعي الأرصدة ذات التكلفة صفر قبل الاعتماد على الأرباح.</p>'+action('count',place()+variant()+input('qty','الرصيد الفعلي','number')+input('cost','تكلفة الوحدة','number')+input('note','سبب التسوية'),'تسجيل الجرد'))+
 section('سجل حركة المخزون',table(['التاريخ','المخزن','الكود','المقاس','التغير','الرصيد','البيان'],books.moves.slice().reverse().map(x=>[stamp(x.date),books.locations[x.w],x.sku,x.size,x.delta,x.balance,x.note])))
}
function purchaseView(){
 const due=books.bills.filter(x=>!x.returned&&x.total>x.paid)
 return section('الموردون',action('vendor',input('name','اسم المورد'),'إضافة مورد')+table(['المورد','المشتريات','الرصيد المستحق'],books.vendors.map(v=>{const bills=books.bills.filter(x=>x.vendor===v&&!x.returned);return [v,cash(bills.reduce((a,x)=>a+x.total,0)),cash(bills.reduce((a,x)=>a+x.total-x.paid,0))]})))+
 section('فاتورة شراء واستلام',!books.vendors.length?'<p>أضيفي المورد أولًا.</p>':action('line',variant()+input('qty','عدد القطع','number',1)+input('cost','سعر شراء الوحدة','number'),'إضافة بند')+'<div id="billLines"></div>'+action('purchase',select('vendor','المورد',books.vendors.map((v,i)=>[i,v]))+input('number','رقم فاتورة المورد')+place()+input('paid','المدفوع الآن','number',0)+payMethod(),'اعتماد الفاتورة وإضافة المخزون'))+
 (due.length?section('سداد للمورد',action('payment',select('ref','الفاتورة',due.map(x=>[x.ref,x.vendor+' · '+x.number+' · '+cash(x.total-x.paid)]))+input('sum','المبلغ','number')+payMethod(),'تسجيل السداد')):'')+
 (books.bills.some(x=>!x.returned)?section('رد فاتورة شراء كاملة','<p>تُخصم الأصناف من مخزن الاستلام بقيمتها الدفترية. سجّلي بعد استرداد المدفوع من المورد فقط.</p>'+action('purchaseReturn',select('ref','فاتورة الشراء',books.bills.filter(x=>!x.returned).map(x=>[x.ref,x.vendor+' · '+x.number+' · استرداد '+cash(x.paid)]))+payMethod(),'رد الفاتورة')):'')+
 section('فواتير المشتريات',books.bills.slice().reverse().map(x=>`<details><summary>${esc(x.ref+' · '+x.vendor+' · '+x.number+(x.returned?' · مرتجعة':''))} · ${cash(x.total)}</summary><p>${stamp(x.date)} · ${esc(books.locations[x.w])} · المتبقي ${cash(x.returned?0:x.total-x.paid)}</p>${table(['الكود','المقاس','الكمية','سعر الوحدة','الإجمالي'],x.lines.map(l=>[l.sku,l.size,l.qty,cash(l.cost),cash(l.cost*l.qty)]))}</details>`).join('')||'<p>لا توجد فواتير.</p>')
}
function billLines(){
 if(!$('#billLines'))return
 $('#billLines').innerHTML=billDraft.map((x,i)=>'<div class="row">'+esc(store.products[x.i].item[1]+' · '+x.size)+' · '+x.qty+' × '+money(x.cost)+btn('حذف','billDraft.splice('+i+',1);billLines()')+'</div>').join('')+'<h3>الإجمالي '+cash(billDraft.reduce((a,x)=>a+x.qty*Math.round(x.cost*100),0))+'</h3>'
}
function accountView(){
 const due=orders.filter(o=>o.receivable>0)
 const accounts=books.accounts.filter(a=>!['1100','1200','2000'].includes(a[0])).map(([code,name])=>[code,code+' · '+name])
 const types=[...new Set(books.accounts.map(a=>a[2]))]
 const manual=books.entries.filter(e=>e.ref==='JV'&&!e.reversed)
 return section('تحصيل الطلبات','<p>الطلبات المسلّمة تُسجّل على حساب العملاء حتى تحصيلها. المبالغ بالجنيه المصري.</p>'+(due.length?action('receipt',select('id','الطلب',due.map(x=>[x.id,x.customer+' #'+x.id+' · '+cash(x.receivable)]))+input('sum','المبلغ','number')+payMethod(),'تسجيل التحصيل'):'<p>لا توجد مستحقات تحصيل.</p>'))+
 (orders.some(o=>o.status===3&&o.receivable!=null)?section('مرتجع طلب كامل','<p>أكدي بعد استلام الأصناف ورد المدفوع شامل الشحن. تعود الكميات إلى المخازن الأصلية.</p>'+action('saleReturn',select('id','الطلب',orders.filter(o=>o.status===3&&o.receivable!=null).map(o=>[o.id,'#'+o.id+' · '+o.customer+' · رد '+cash(Math.round(o.total*100)-o.receivable)]))+payMethod(),'تسجيل المرتجع')):'')+
 section('قيد يومية','<p>للمصروف النقدي اختاري المصروف مدينًا والخزينة دائنة. حركات العملاء والموردين والمخزون تُرحّل من شاشاتها.</p>'+action('journal',select('dr','مدين',accounts)+select('cr','دائن',accounts)+input('sum','القيمة','number')+input('note','البيان'),'ترحيل القيد'))+
 section('إضافة حساب',action('account',input('code','كود الحساب')+input('name','اسم الحساب')+select('type','النوع',types.map(t=>[t,t])),'إضافة الحساب'))+
 (manual.length?section('تصحيح قيد يدوي',action('reverse',select('id','القيد',manual.map(e=>[e.id,e.id+' · '+e.note+' · '+cash(e.cents)])),'تسجيل قيد عكسي')):'')+
 section('دفتر اليومية',journalTable(books.entries))
}
function journalTable(entries){
 const labels=new Map(books.accounts)
 return table(['رقم','التاريخ','المرجع','مدين','دائن','المبلغ','البيان'],entries.slice().reverse().map(e=>[e.id,stamp(e.date),e.ref,labels.get(e.dr),labels.get(e.cr),cash(e.cents),e.note]))
}
function accountLedger(){
 const code=$('#accountCode').value
 const start=reportStart?new Date(reportStart+'T00:00:00').getTime():0
 const end=reportEnd?new Date(reportEnd+'T23:59:59.999').getTime():Infinity
 let balance=0
 const labels=new Map(books.accounts),rows=[]
 for(const e of books.entries){
  if(e.date>end||(e.dr!==code&&e.cr!==code))continue
  const debit=e.dr===code
  balance+=debit?e.cents:-e.cents
  if(e.date>=start)rows.push([stamp(e.date),e.ref,e.note,labels.get(debit?e.cr:e.dr),debit?cash(e.cents):'',debit?'':cash(e.cents),cash(balance)])
 }
 $('#accountRows').innerHTML=table(['التاريخ','المرجع','البيان','المقابل','مدين','دائن','الرصيد المدين'],rows)+'<p>الرصيد حتى نهاية الفترة '+cash(balance)+'</p>'
}
function exportBook(){
 const rows=[['رقم','التاريخ','المرجع','مدين','دائن','القيمة بالجنيه','البيان']]
 const labels=new Map(books.accounts)
 for(const e of books.entries)rows.push([e.id,stamp(e.date),e.ref,labels.get(e.dr),labels.get(e.cr),e.cents/100,e.note])
 const quote=x=>'"'+String(x).replace(/^([=+@-])/, "'$1").replaceAll('"','""')+'"'
 const blob=new Blob(['\uFEFF'+rows.map(row=>row.map(quote).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'})
 const a=document.createElement('a')
 a.href=URL.createObjectURL(blob);a.download='Queen-L-Journal.csv';a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
function reportView(){
 const unpriced=books.bins.reduce((sum,row)=>sum+(row.value===0?row.qty:0),0)
 const warning=unpriced?section('تنبيه قبل قراءة الأرباح','<p role=alert>في المخازن حاليًا '+unpriced+' قطعة برصيد تكلفته صفر. راجعي تكلفة الوحدة من المخازن ← جرد وتقييم الرصيد قبل البيع أو إضافة مشتريات لنفس المقاس. تعديل التكلفة لا يغيّر تكلفة المبيعات السابقة.</p>'):''
 return warning+section('الفترة المالية',grid(input('from','من','date',reportStart)+input('until','إلى','date',reportEnd))+btn('عرض التقرير','updateReport()')+btn('طباعة التقرير','window.print()')+btn('تصدير اليومية كاملة CSV','exportBook()'))+'<div id="statements"></div>'
}
function updateReport(){
 if(!$('#statements'))return
 reportStart=$('[name=from]').value;reportEnd=$('[name=until]').value
 if(reportStart&&reportEnd&&reportEnd<reportStart){note('راجعي الفترة');return}
 const end=reportEnd?new Date(reportEnd+'T23:59:59.999').getTime():Infinity
 const start=reportStart?new Date(reportStart+'T00:00:00').getTime():0
 const all=books.entries.filter(e=>e.date<=end),period=all.filter(e=>e.date>=start)
 const ledger=rows=>books.accounts.map(([c,name,type])=>{
  let dr=0,cr=0
  for(const e of rows){if(e.dr===c)dr+=e.cents;if(e.cr===c)cr+=e.cents}
  return {c,name,type,dr,cr,balance:dr-cr}
 })
 const trial=ledger(period),closing=ledger(all)
 const net=(a,t)=>a.filter(x=>x.type===t).reduce((n,x)=>n+x.balance,0)
 const profit=a=>-net(a,'إيرادات')-net(a,'مصروفات')
 const metrics=[['الإيرادات',-net(trial,'إيرادات')],['التكاليف والمصروفات',net(trial,'مصروفات')],['صافي النتيجة',profit(trial)],['النقد والبنك حتى نهاية الفترة',closing[0].balance+closing[1].balance]]
 const total=trial.reduce((n,x)=>n+x.dr,0)
 $('#statements').innerHTML='<div class="stats">'+metrics.map(([name,n])=>'<div class="stat">'+name+'<strong>'+cash(n)+'</strong></div>').join('')+'</div>'+
 section('ميزان حركة الفترة',table(['الكود','الحساب','النوع','مدين','دائن','صافي مدين'],[...trial.map(x=>[x.c,x.name,x.type,cash(x.dr),cash(x.cr),cash(x.balance)]),['','الإجمالي','',cash(total),cash(trial.reduce((n,x)=>n+x.cr,0)),'']]))+
 section('المركز المالي حتى نهاية الفترة',table(['الحساب','القيمة'],[...closing.filter(x=>!['إيرادات','مصروفات'].includes(x.type)).map(x=>[x.name,cash(x.type==='أصول'?x.balance:-x.balance)]),['إجمالي الأصول',cash(net(closing,'أصول'))],['النتيجة التراكمية',cash(profit(closing))],['الالتزامات وحقوق الملكية مع النتيجة',cash(-net(closing,'التزامات')-net(closing,'حقوق ملكية')+profit(closing))]]))+
 section('كشف حساب','<select id="accountCode" onchange="accountLedger()">'+opts(books.accounts.map(a=>[a[0],a[0]+' · '+a[1]]))+'</select><div id="accountRows"></div>')+
 section('حركة الفترة',journalTable(period))
 accountLedger()
}
function bindManagement(){
 billLines();updateReport()
 for(const form of page.querySelectorAll('form.operation'))form.onsubmit=async e=>{
  e.preventDefault()
  if(busy||dirty)return note('احفظي تعديلات المتجر أولًا')
  const d={...Object.fromEntries(new FormData(form)),kind:form.dataset.kind,version:store.version}
  for(const k of ['w','to','qty','cost','paid','sum','vendor','id','bank'])if(k in d)d[k]=Number(d[k])
  if(d.variant){const [i,k]=d.variant.split(':').map(Number);d.i=i;d.size=store.products[i].sizes[k].size}
  if(d.kind==='line'){
   if(!Number.isInteger(d.qty)||d.qty<1||d.cost<=0)return note('راجعي الكمية والتكلفة')
   billDraft.push({i:d.i,size:d.size,qty:d.qty,cost:d.cost});billLines();return
  }
  if(d.kind==='purchase'){if(!billDraft.length)return note('أضيفي بندًا أولًا');d.lines=billDraft}
  if(!['vendor','warehouse','account'].includes(d.kind)&&!confirm(d.kind.endsWith('Return')?'تأكيد مرتجع كامل وتسجيل رد المبلغ؟':'تسجيل الحركة الآن؟'))return
  busy=true;$('#panel').inert=true
  try{
   const result=await api('business',d)
   if(d.kind==='purchase')billDraft=[]
   accept(result);note('تم تسجيل الحركة')
  }catch(err){note(err.message)}finally{busy=false;$('#panel').inert=false}
 }
}


