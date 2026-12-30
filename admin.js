const $=s=>document.querySelector(s),page=$('#page')
let overviewStart='',overviewEnd=''
const tabs=['لوحة التقارير','المنتجات والمخزون','الطلبات','الهوية والألوان','الصفحة الرئيسية','نصوص المتجر','الأسئلة والمقاسات','إعدادات الطلب','كلمة المرور','آراء العميلات','النشرة والتواصل',...moreTabs]
const statuses=['جديد','قيد التجهيز','تم الشحن','تم التسليم','ملغي','مرتجع']
let subscribers=[],store,orders,tab=0,edit=-1,dirty=false,bindings=[],timer,busy=false
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
function note(msg){
 clearTimeout(timer);$('output').textContent=msg;$('output').hidden=false
 timer=setTimeout(()=>$('output').hidden=true,5000)
}
async function api(route,data){
 const res=await fetch('/api/'+route,data===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
 const value=await res.json()
 if(res.status===401){$('#login').hidden=false;$('#panel').hidden=true}
 if(!res.ok)throw Error(value.error||'تعذر تنفيذ الطلب')
 return value
}
function mark(){dirty=true;$('#quick').hidden=true;$('#save').hidden=false;$('#discard').hidden=false;$('#save').disabled=busy;$('#save').textContent='حفظ التغييرات •'}
window.onbeforeunload=e=>{if(dirty||billDraft.length){e.preventDefault();e.returnValue=''}}
function accept(state){
 store=state.store;managementInit(state);orders=state.orders;subscribers=state.subscribers||[];dirty=false
 $('#panel').hidden=false;$('#login').hidden=true
 $('#signin').reset();render()
}
$('#signin').onsubmit=async e=>{
 e.preventDefault()
 try{await api('login',{pass:e.target.pass.value});accept(await api('admin'))}catch(err){note(err.message)}
}
function leave(){return !dirty||confirm('تجاهل التغييرات غير المحفوظة؟')}
$('#logout').onclick=async()=>{if(leave()){dirty=false;await api('logout',{});location.reload()}}
$('#save').onclick=async()=>{
 if(busy)return
 busy=true;$('#panel').inert=true
 try{accept(await api('save',store));note('تم الحفظ. حدّثي صفحة المتجر لمعاينة التغييرات')}catch(e){note(e.message)}
 finally{busy=false;$('#panel').inert=false}
}
function go(n){
 if(busy)return
 if(billDraft.length&&n!==15){if(!confirm('تجاهل بنود فاتورة الشراء غير المحفوظة؟'))return;billDraft=[]}
 if((n===2||n===8||n>=14)&&dirty){note('احفظي التغييرات أولًا');return}
 tab=n;edit=-1;render();window.scrollTo(0,0)
}
function applyOverviewRange(start,end){
 if(start&&end&&end<start)return note('تاريخ النهاية يجب أن يكون بعد تاريخ البداية')
 overviewStart=start;overviewEnd=end;tab=0;edit=-1;render()
}
function setOverviewPeriod(){applyOverviewRange($('#dashboardFrom').value,$('#dashboardTo').value)}
function quickOverviewPeriod(which){
 const now=new Date(),today=new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10)
 if(which==='all')return applyOverviewRange('','')
 let from=new Date(now)
 if(which==='today')from=now
 else if(which==='week')from.setDate(now.getDate()-6)
 else if(which==='month')from=new Date(now.getFullYear(),now.getMonth(),1)
 const start=new Date(from.getTime()-from.getTimezoneOffset()*60000).toISOString().slice(0,10)
 applyOverviewRange(start,today)
}
function field(obj,key,label,type='text',options=[]){
 const n=bindings.push([obj,key])-1,v=obj[key],attr=' data-id="'+n+'" '
 const input=type==='area'?'<textarea dir="auto"'+attr+'>'+esc(v)+'</textarea>':type==='select'?'<select'+attr+'>'+options.map(([k,name])=>'<option value="'+esc(k)+'" '+(v===k?'selected':'')+'>'+esc(name)+'</option>').join('')+'</select>':'<input dir="auto" type="'+type+'" '+attr+(type==='checkbox'?(v?'checked':''):'value="'+esc(v)+'"')+(type==='number'?' min="0"':'')+'>'
 return '<label>'+esc(label)+input+'</label>'
}
page.oninput=e=>{
 const el=e.target
 if(el.dataset.id==null)return
 const [obj,key]=bindings[el.dataset.id]
 obj[key]=el.type==='checkbox'?el.checked:typeof obj[key]==='number'?(el.value===''?-1:Number(el.value)):el.value
 mark()
}
function upload(obj,key,title){
 const id=bindings.push([obj,key])-1
 return '<div class="actions"><img class="thumb" src="/'+esc(obj[key])+'"><label>'+title+'<input type="file" accept="image/jpeg,image/png,image/webp" onchange="sendImage(this,'+id+')"></label></div>'
}
async function sendImage(el,i){
 const file=el.files[0];if(!file)return
 if(file.size>5242880)return note('أقصى حجم للصورة ٥ ميجابايت')
 const [obj,key]=bindings[i]
 busy=true;$('#panel').inert=true
 try{
 const content=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=reject;reader.readAsDataURL(file)})
 obj[key]=(await api('upload',{content})).image;mark();render();note('تم رفع الصورة. اضغطي حفظ لاعتمادها')
 }catch(e){note(e.message)}finally{busy=false;$('#panel').inert=false;$('#save').disabled=!dirty}
}
const section=(title,html)=>'<section><h2>'+esc(title)+'</h2>'+html+'</section>'
const grid=html=>'<div class="grid">'+html+'</div>'
const pair=(arr,key,title,type)=>grid(field(arr,key+1,title+' بالعربي',type)+field(arr,key,title+' بالإنجليزي',type))
const btn=(text,action)=>'<button onclick="'+action+'">'+text+'</button>'
const quantity=p=>p.sizes.reduce((sum,x)=>sum+x.stock,0)
const products=()=>store.products.flatMap((p,i)=>p?[[i,p.item[1]+' · '+p.sku]]:[])
﻿const paths=[
'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M8 4l9 5',
'M4 7h16l1 14H3zM8 9V6a4 4 0 0 1 8 0v3',
'M12 3a9 9 0 1 0 0 18c4 0 0-6 4-6h2c6 0 4-12-6-12M7 12h1m1-4h1m4 0h1m1 3h1',
'M3 10l9-8 9 8v11H3zM9 21v-8h6v8',
'M4 6V3h16v3M12 3v18M8 21h8',
'M3 4h18v14H9l-6 4zM8 9h8M8 13h5',
'M2 7h20M2 17h20M8 4v6m8 4v6',
'M5 10h14v11H5zM8 10V6a4 4 0 0 1 8 0v4M12 14v3',
'M3 5h18v14H3zM3 9h18M7 15h3',
'M12 4v16M4 12h16','M4 12h16M10 6l-6 6 6 6',
'M20 4v6h-6M4 20v-6h6M20 10a8 8 0 0 0-15-2m-1 6a8 8 0 0 0 15 2',
'M4 20l1-5L17 3l4 4L9 19zM14 6l4 4',
'M4 4h16v16H4zM4 9h16M9 2v4M15 2v4']
const icon=i=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[i]}"/></svg>`
const money=n=>Number(n).toLocaleString('en-US')+' ج.م'
const stamp=n=>new Date(n).toLocaleString('ar-EG-u-nu-latn',{day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit'})
const link=(label,n)=>`<button class="link" onclick="go(${n})">${label} ${icon(11)}</button>`
function overview(){
 const ps=store.products.filter(Boolean),sizes=ps.flatMap(p=>p.sizes)
 const fresh=orders.filter(o=>o.status===0).length
 const done=orders.filter(o=>o.status===3)
 const count=sizes.reduce((a,b)=>a+b.stock,0)
 const metrics=[
 [9,'قيمة الطلبات المسلّمة',money(done.reduce((a,b)=>a+(b.total||0),0)),done.length+' طلب مكتمل',2],
 [2,'إجمالي الطلبات',orders.length,fresh+' طلب جديد',2],
 [1,'المنتجات',ps.length,ps.filter(p=>p.active).length+' معروض في المتجر',1],
 [7,'المخزون المتاح',count,sizes.filter(s=>s.stock<=2).length+' مقاس يحتاج متابعة',1]]
 const parts=new Map()
 for(const s of sizes)parts.set(s.size,(parts.get(s.size)||0)+s.stock)
 let start=0
 const colors=['#D90072','#EFB3D1','#680737','#F4CFE0']
 const series=[...parts].sort((a,b)=>b[1]-a[1])
 if(series.length>4)series.push(['أخرى',series.splice(3).reduce((a,x)=>a+x[1],0)])
 const arcs=series.map(([,q],i)=>{const from=start;start+=100*q/(count||1);return colors[i]+' '+from+'% '+start+'%'}).join(',')
 const chart=`<section class="inventory"><h2>توزيع المخزون</h2><small>عدد القطع حسب المقاس</small>
 <div class="ring" style="background:${count?'conic-gradient('+arcs+')':'#FCE7F2'}"><div><strong>${count}</strong>قطعة</div></div>
 ${series.map(([name,q],i)=>`<div class="legend"><i style="background:${colors[i]}"></i><bdi>${esc(name)}</bdi><b>${q}</b><small>${Math.round(q*100/(count||1))}%</small></div>`).join('')}</section>`
 const since=overviewStart?new Date(overviewStart+'T00:00:00').getTime():0
 const until=overviewEnd?new Date(overviewEnd+'T23:59:59.999').getTime():Infinity
 const periodOrders=orders.filter(o=>o.id>=since&&o.id<=until)
 const delivered=periodOrders.filter(o=>o.status===3)
 const revenue=delivered.reduce((sum,o)=>sum+(Number(o.total)||0),0)
 const pending=periodOrders.filter(o=>o.status<3).length
 const sold=delivered.reduce((sum,o)=>sum+(o.cart||[]).reduce((n,x)=>n+(Number(x.qty)||0),0),0)
 const ledgerStart=overviewStart?new Date(overviewStart+'T00:00:00').getTime():0
 const ledgerEnd=overviewEnd?new Date(overviewEnd+'T23:59:59.999').getTime():Infinity
 const entries=(books?.entries||[]).filter(e=>e.date>=ledgerStart&&e.date<=ledgerEnd)
 const income=(books?.accounts||[]).filter(a=>a[2]==='إيرادات').reduce((sum,a)=>sum+entries.reduce((n,e)=>n+(e.cr===a[0]?e.cents:e.dr===a[0]?-e.cents:0),0),0)
 const expenses=(books?.accounts||[]).filter(a=>a[2]==='مصروفات').reduce((sum,a)=>sum+entries.reduce((n,e)=>n+(e.dr===a[0]?e.cents:e.cr===a[0]?-e.cents:0),0),0)
 const net=income-expenses
 const low=sizes.filter(s=>s.stock<=2).length
 const periodLabel=overviewStart||overviewEnd?`${overviewStart||'البداية'} — ${overviewEnd||'اليوم'}`:'كل الفترة'
 const reportTools=`<section class="dashboardIntro"><div class="bar"><div><span class="kicker">QUEEN L · BUSINESS OVERVIEW</span><h2>ملخص أداء المتجر</h2><p>متابعة المبيعات والطلبات والمخزون والحركة المالية في مكان واحد.</p></div><div class="dashboardRange"><label>من<input id="dashboardFrom" type="date" value="${overviewStart}"></label><label>إلى<input id="dashboardTo" type="date" value="${overviewEnd}"></label><button class="primary" onclick="setOverviewPeriod()">تطبيق الفترة</button></div></div><div class="rangeChips"><button onclick="quickOverviewPeriod('today')">اليوم</button><button onclick="quickOverviewPeriod('week')">آخر ٧ أيام</button><button onclick="quickOverviewPeriod('month')">هذا الشهر</button><button onclick="quickOverviewPeriod('all')">كل الفترة</button><span>الفترة: ${periodLabel}</span></div></section>`
 const finance=`<section class="financeCard"><div class="bar"><div><span class="kicker">FINANCIAL SNAPSHOT</span><h2>الملخص المالي</h2><small>الأرقام من القيود المسجلة خلال الفترة</small></div>${link('التقرير المالي الكامل',17)}</div><div class="financeStats"><div><span>الإيرادات</span><b>${cash(income)}</b></div><div><span>المصروفات والتكاليف</span><b>${cash(expenses)}</b></div><div class="${net<0?'negative':'positive'}"><span>صافي النتيجة</span><b>${cash(net)}</b></div><div><span>قيمة الطلبات المسلّمة</span><b>${money(revenue)}</b></div></div><div class="financeFoot">${entries.length} قيدًا في الفترة · ${sold} قطعة ضمن الطلبات المسلّمة</div></section>`
 const alerts=`<section class="attentionCard"><div class="bar"><h2>ما يحتاج متابعة</h2><span class="attentionCount">${fresh+low}</span></div><button class="attentionRow" onclick="go(2)"><span class="attentionIcon">${icon(2)}</span><span><b>${fresh} طلب جديد</b><small>طلبات تنتظر بدء التجهيز</small></span>${icon(11)}</button><button class="attentionRow" onclick="go(1)"><span class="attentionIcon">${icon(1)}</span><span><b>${low} مقاس منخفض المخزون</b><small>قطعتان أو أقل متاحتان</small></span>${icon(11)}</button><button class="attentionRow" onclick="go(15)"><span class="attentionIcon">${icon(7)}</span><span><b>المخزون المتاح</b><small>${count} قطعة في ${ps.length} منتج</small></span>${icon(11)}</button></section>`
 return reportTools+`<div class="stats">${metrics.map(([i,label,v,n,target])=>`<button class="stat" onclick="go(${target})"><span>${icon(i)}${label}</span><strong>${v}</strong><small>${n}</small></button>`).join('')}</div>
 <div class="dashboardColumns">${finance}${alerts}</div>
 <div class="split"><section><div class="bar"><h2>حالة المنتجات</h2>${link('كل المنتجات',1)}</div>${productRows(products().sort(([a],[b])=>quantity(store.products[a])-quantity(store.products[b])).slice(0,5),false)}</section>${chart}</div>
 <section><div class="bar"><h2>آخر الطلبات</h2>${link('كل الطلبات',2)}</div>${orderList(periodOrders.slice(0,5),false)}</section>`
}
function productRows(list,full){
 return `<div class="productTable ${full?'full':''}"><div class="columns"><span>المنتج</span><span>السعر</span><span>المخزون</span><span>الحالة</span><span></span></div>`+list.map(([i])=>{
 const p=store.products[i],qty=quantity(p)
 return `<div class="row product" data-mode="${p.active?'visible':'hidden'} ${qty&&!p.soldOut?'available':'sold'} ${p.sizes.some(x=>x.stock<=2)?'low':''}">
 <div class="productName"><img src="/${esc(p.image)}" alt=""><div><b>${esc(p.item[1])}</b><small><bdi>${esc(p.sku)}</bdi> · ${esc(p.item[4])}</small></div></div>
 <b>${money(p.item[2]*(100-p.discount)/100)}${p.discount?`<small>−${p.discount}%</small>`:''}</b><span>${qty} قطعة</span>
 <span class="badge ${p.active&&qty&&!p.soldOut?'':'muted'}">${!p.active?'مخفي':qty&&!p.soldOut?'معروض':'نفد'}</span>
 <button aria-label="تعديل المنتج" title="تعديل" onclick="openProduct(${i})">${icon(13)}</button>
 ${full?`<div class="variants"><small>${esc(p.item[0])} · ${esc(p.piece[1])}</small>${p.sizes.map(v=>`<bdi class="${v.stock<=2?'low':''}">${esc(v.size)} · ${v.stock}</bdi>`).join('')}</div>`:''}</div>`
 }).join('')+'</div>'+empty(!list.length)
}
const empty=show=>'<div class="empty" '+(show?'':'hidden')+'>لا توجد نتائج مطابقة</div>'
function filters(labels,placeholder){
 return `<div class="tools"><input type="search" placeholder="${placeholder}" oninput="filterTable()"><select aria-label="تصفية حسب الحالة" onchange="filterTable()"><option value="">كل الحالات</option>${labels.map(([key,name])=>`<option value="${key}">${name}</option>`).join('')}</select></div>`
}
function filterTable(){
 const q=$('.tools input').value.trim().toLowerCase(),filter=$('.tools select').value
 let count=0
 page.querySelectorAll('[data-mode]').forEach(row=>{
 row.hidden=!row.textContent.toLowerCase().includes(q)||!!filter&&!row.dataset.mode.split(' ').includes(filter)
 if(!row.hidden)count++
 })
 if($('.empty'))$('.empty').hidden=!!count
}
function listProducts(){
 return '<section>'+filters([['visible','معروض'],['hidden','مخفي'],['low','مقاس متبقي منه قطعتان أو أقل'],['sold','نفد بالكامل']],'ابحث بالاسم أو الكود أو التصنيف')+productRows(products(),true)+'</section>'
}
function orderView(){
 return '<section>'+filters(statuses.map((s,i)=>[i,s]),'ابحث بالاسم أو الهاتف أو رقم الطلب')+orderList(orders)+'</section>'
}
function orderList(list,full=true){
 if(!list.length)return '<div class="blank">'+icon(2)+'<b>لا توجد طلبات حتى الآن</b><small>عند وصول أول طلب، ستظهر بياناته وحالته هنا.</small></div>'
 return list.map(o=>`<details class="order" data-mode="${o.status}">
 <summary><div><b>${esc(o.customer)}</b><small>#${o.id}</small></div><span>${stamp(o.id)}</span><b>${o.total!=null?money(o.total):'طلب قديم'}</b><span class="badge">${statuses[o.status]}</span></summary>
 <div class="orderBody"><div class="bar"><div><small>بيانات التوصيل</small><bdi>${esc(o.phone)}</bdi>${o.phone2?'<br><small>موبايل إضافي: <bdi>'+esc(o.phone2)+'</bdi></small>':''}<p>${esc(o.address)}</p></div>
 ${full&&o.status<3?`<label>حالة الطلب<select onchange="statusChange(${o.id},this)">${statuses.slice(0,5).map((s,i)=>'<option value="'+i+'" '+(i===o.status?'selected':'')+'>'+s+'</option>').join('')}</select></label>`:''}</div>
 ${o.cart.map(x=>`<div class="row">${store.products[x.i]?'<img src="/'+esc(store.products[x.i].image)+'" alt="">':''}<div class="grow"><b>${esc(x.name||store.products[x.i]?.item[1])}</b><small>${esc(x.sku)} · المقاس ${esc(x.size)} · الكمية ${x.qty}</small></div>${x.price!=null?money(x.price*x.qty):''}</div>`).join('')}
 ${o.total!=null?`<div class="bar"><span>المنتجات ${money(o.total-o.shipping)}</span><span>الشحن ${money(o.shipping)}</span><b>الإجمالي ${money(o.total)}</b></div>`:''}</div></details>`).join('')+empty(false)
}
function toolbar(){
 const date=new Date().toLocaleDateString('ar-EG-u-nu-latn',{weekday:'long',day:'numeric',month:'long',year:'numeric'})
 $('#today').innerHTML=icon(14)+date
 $('#quick').innerHTML=(tab===0||tab===2?'<button title="تحديث البيانات" aria-label="تحديث البيانات" onclick="if(leave())reloadOrders()">'+icon(12)+'</button>':'')+((tab===0||tab===1)&&edit<0?'<button class="primary" onclick="newProduct()">'+icon(10)+' إضافة منتج</button>':'')
 $('#quick').hidden=dirty
}


function openProduct(i){tab=1;edit=i;render();window.scrollTo(0,0)}
function newProduct(){
 store.products.push({item:['','',0,'',''],piece:['','','',''],image:'0.webp',sku:'QL-'+Date.now(),active:false,soldOut:false,discount:0,gallery:[],sizes:[{size:'M',stock:0}]})
 mark();openProduct(store.products.length-1)
}
function removeProduct(i){
 if(confirm('حذف المنتج عند الحفظ؟ سيظل سجل الطلبات محفوظًا.')){
 store.products[i]=null;for(const g of [...store.groups,...store.blocks])g.ids=g.ids.filter(id=>id!==i);mark();go(1)
 }
}
function catalog(){
 if(edit<0)return listProducts()
 const p=store.products[edit]
 return '<div class="actions">'+btn('→ المنتجات','go(1)')+btn('حذف المنتج','removeProduct('+edit+')')+'</div>'+section('تفاصيل المنتج',upload(p,'image','صورة المنتج')+galleryFields(p)+field(p,'active','إظهار المنتج في المتجر','checkbox')+grid(field(p,'sku','كود المنتج')+field(p.item,2,'السعر بالجنيه','number'))+pair(p.item,0,'الاسم')+pair(p.item,3,'التصنيف')+pair(p.piece,0,'اللون')+pair(p.piece,2,'الوصف','area'))+section('المقاسات والمخزون',p.sizes.map((v,i)=>'<div class="actions">'+field(v,'size','المقاس')+field(v,'stock','الكمية','number')+btn('حذف','sizeRow('+i+')')+'</div>').join('')+btn('إضافة مقاس','sizeRow(-1)'))
}
function sizeRow(i){
 const rows=store.products[edit].sizes
 if(i<0)rows.push({size:'',stock:0});else rows.splice(i,1)
 mark();render()
}
async function statusChange(id,el){
 const status=+el.value
 if(status>=3&&!confirm('سيتم إغلاق الطلب نهائيًا.'+(status===4?' وإرجاع الكميات المحجوزة.':'')+' متابعة؟'))return render()
 try{accept(await api('status',{id,status,version:store.version}));note('تم تحديث الطلب')}catch(e){render();note(e.message)}
}
function identity(){
 return section('هوية المتجر',field(store,'brand','اسم المتجر وعنوان الصفحة')+upload(store,'logo','الشعار وأيقونة المتجر')+btn('استعادة الشعار الأصلي',"store.logo='logo.svg';mark();render()")+field(store,'language','اللغة الافتراضية للزائر الجديد','select',[['ar','العربية'],['en','English']]))+
 section('ألوان الواجهة',grid(['الشريط العلوي','الفوتر','الخلفية','العناوين وأزرار الشراء','زر البانر','النصوص','خلفية التنسيقات'].map((title,i)=>field(store.theme,i,title,'color')).join('')))
}
function home(){
 const options=[[-1,'كل المنتجات'],...products()]
 return section('الموسم',pair(store.season,0,'العنوان الصغير')+btn('إضافة بانر','addBanner()'))+store.slides.map((s,i)=>section('البانر '+(i+1),(store.slides.length>1?btn('حذف البانر','store.slides.splice('+i+',1);mark();render()'):'')+upload(s,2,'صورة البانر')+pair(s,0,'العنوان')+field(s,3,'وجهة الزر','select',options))).join('')+section('تنسيق القطع',field(store,'story','إظهار القسم','checkbox')+grid(store.pair.map((x,i)=>field(store.pair,i,'القطعة '+(i+1),'select',products())).join(''))+'<p>اختاري قطعتين ظاهرتين لعرض القسم.</p>')
}
function faq(){
 return store.faq.map((f,i)=>section(i===0?'دليل المقاسات':'سؤال '+(i+1),pair(f,0,'السؤال')+pair(f,2,'الإجابة','area')+(i>=4?btn('حذف','store.faq.splice('+i+',1);mark();render()'):''))).join('')+btn('إضافة سؤال',"store.faq.push(['','','','']);mark();render()")
}
function render(){
 bindings=[]
 $('aside img').src='/'+store.logo
 $('nav').innerHTML=tabs.map((name,i)=>'<button class="'+(tab===i?'selected':'')+'" onclick="go('+i+')">'+icon(i>=11?[1,9,5,1,2,9,0][i-11]:i===9?6:i===10?5:i)+name+'</button>').join('')
 $('header h1').textContent=edit>=0?(store.products[edit].item[1]||'منتج جديد'):tabs[tab];toolbar()
 $('#discard').hidden=!dirty;$('#save').hidden=!dirty
 $('#save').disabled=!dirty
 $('#save').textContent=dirty?'حفظ التغييرات •':'حفظ التغييرات'
 const views=[overview,catalog,orderView,identity,home,
 ()=>section('عنوان كل قسم ونصوصه',store.labels.map((l,i)=>pair(l,0,['المجموعة في القائمة','التسوق','الإطلالات','زر المجموعة','عنوان المنتجات','الفلتر','عنوان التنسيق الصغير','عنوان التنسيق','نص التنسيق','زر التنسيق','عنوان الأسئلة','رابط التنسيق','رابط الأسئلة','رابط الطلب','العودة للأعلى'][i],i===8?'area':'text')).join('')),
 faq,()=>section('الطلب والتواصل',field(store,'accept','استقبال طلبات تجريبية','checkbox')+field(store,'shipping','رسوم الشحن الثابتة بالجنيه','number')+field(store,'contact','بيانات التواصل في الفوتر')+pair(store.policy,0,'سياسة الشحن والاستبدال','area')),
 ()=>section('تغيير كلمة المرور','<form id="security"><label>كلمة المرور الحالية<input type="password" name="old" required autocomplete="current-password"></label><label>الجديدة (١٢ حرفًا على الأقل)<input type="password" minlength="12" name="pass" required autocomplete="new-password"></label><button class="primary">حفظ وتسجيل الخروج</button></form>'),reviewsView,newsletterView,groupsView,salesView,contentView,inventoryView,purchaseView,accountView,reportView]
 page.className=edit>=0?'editor':tab===5?'copyfields':'';page.innerHTML=views[tab]();bindManagement()
 if(tab===8)$('#security').onsubmit=async e=>{e.preventDefault();try{await api('password',Object.fromEntries(new FormData(e.target)));location.reload()}catch(err){note(err.message)}}
}
async function reloadOrders(){try{accept(await api('admin'))}catch(e){note(e.message)}}
api('admin').then(accept).catch(()=>{})

$('#discard').onclick=()=>{if(leave()){edit=-1;reloadOrders()}}

function reviewsView(){
 const list=store.reviews||[]
 const preview=store.reviews===undefined
 const intro=preview?'يعرض المتجر أمثلة مميزة بعبارة «للمعاينة فقط». تختفي عند حفظ أول رأي أو إخفاء الشريط.':'تظهر الآراء بعد الحفظ. عند حذف آخر رأي يختفي الشريط.'
 return section('شريط آراء العميلات','<p>'+intro+'</p><p>استخدمي اسم العرض والتعليق المصرّح بنشرهما فقط. يكفي إدخال التعليق بلغة واحدة.</p><div class="actions">'+btn('+ إضافة رأي','addReview()')+(preview?btn('إخفاء الأمثلة','store.reviews=[];mark();render()'):'')+'</div>')+
 list.map((review,i)=>section('رأي '+(i+1),grid(field(review,'name','اسم العرض')+field(review,'rating','التقييم','select',[5,4,3,2,1].map(n=>[n,'★'.repeat(n)])))+pair(review.copy,0,'التعليق','area')+btn('حذف الرأي','deleteReview('+i+')'))).join('')
}
function addReview(){
 store.reviews??=[]
 store.reviews.unshift({name:'',rating:5,copy:['','']})
 mark();render()
 page.querySelector('input').focus()
}
function deleteReview(i){
 if(confirm('حذف هذا الرأي عند الحفظ؟')){store.reviews.splice(i,1);mark();render()}
}

function newsletterView(){
 store.social??=['','','','']
 return section('حسابات التواصل',grid(['YouTube','Facebook','X','Instagram'].map((name,i)=>field(store.social,i,name,'url')).join(''))+'<p>تظهر الأيقونات دائمًا، ويتفعّل كل رابط بعد حفظه.</p>')+
 section('مشتركو النشرة ('+subscribers.length+')',btn('تحديث القائمة','if(leave())reloadOrders()')+'<p>التسجيل محلي. لا يتم إرسال رسائل تلقائية.</p>'+subscribers.map(x=>'<div class="row"><bdi>'+esc(x.email)+'</bdi><small>'+stamp(x.date)+'</small></div>').join(''))
}


function addBanner(){if(store.slides.length>=12)return note('الحد ١٢ بانر');store.slides.push(['New','جديد','hero.webp',-1]);mark();render()}
