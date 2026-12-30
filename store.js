const $=s=>document.querySelector(s), dialog=$('dialog'), body=$('article')
let ar=localStorage.lang==='ar', slide=0, fav=JSON.parse(localStorage.favorites||'[]'), cart=JSON.parse(localStorage.basket||'[]')
const t=(en,arabic)=>ar?arabic:en
let config,items,pieces,ids,categories,shown
const photo=i=>config.products[i].image
const stock=(i,size)=>config.products[i].soldOut?0:config.products[i].sizes.find(x=>x.size===size)?.stock||0
const left=(i,size)=>stock(i,size)-(cart.find(x=>x.i===i&&x.size===size)?.qty||0)
const visible=i=>ids.includes(i)
const category=i=>items[i][3+Number(ar)]
const nameOf=i=>items[i][+ar],price=n=>n.toLocaleString('en-US')+t(' EGP',' ج.م')
const heart='<svg viewBox="0 0 24 24"><path d="M12 21 3 12C-3 5 7 0 12 7 17 0 27 5 21 12Z"/></svg>'
function show(title,html){
 $('dialog h3').textContent=title
 body.innerHTML=html
 dialog.showModal()
 dialog.scrollTop=0
}
$('#close').onclick=()=>dialog.close()
dialog.onclick=e=>{if(e.target===dialog && (e.clientX<dialog.getBoundingClientRect().left||e.clientX>dialog.getBoundingClientRect().right))dialog.close()}
const campaign=$('.hero')
const motionPref=matchMedia('(prefers-reduced-motion: reduce)')
let paused=motionPref.matches, timer, touchOrigin
const cycle=$('#cycle')
function schedule(){
 clearTimeout(timer)
 cycle.textContent=paused?'▷':'Ⅱ'
 cycle.setAttribute('aria-label',paused?t('Play slideshow','تشغيل العرض'):t('Pause slideshow','إيقاف العرض'))
 if(!paused&&!document.hidden&&config.slides.length>1)timer=setTimeout(()=>{
  if(!dialog.open&&window.scrollY<campaign.offsetHeight&&!touchOrigin&&!campaign.querySelector(':focus-visible'))hero(slide+1)
  else schedule()
 },7000)
}
cycle.onclick=()=>{paused=!paused;schedule()}
motionPref.onchange=()=>{paused=motionPref.matches;schedule()}
document.addEventListener('visibilitychange',()=>{if(config)schedule()})
campaign.addEventListener('touchstart',e=>{touchOrigin=e.touches.length===1?e.touches[0]:null},{passive:true})
campaign.addEventListener('touchcancel',()=>touchOrigin=null)
campaign.addEventListener('touchend',e=>{
 if(!touchOrigin)return
 const dx=e.changedTouches[0].clientX-touchOrigin.clientX,dy=e.changedTouches[0].clientY-touchOrigin.clientY
 touchOrigin=null
 if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.5)hero(slide+(dx<0?1:-1))
})
function hero(n){
 const banners=config.slides
 if(!campaign.querySelector('picture')){
  banners.forEach(([, ,src],i)=>{
   const picture=document.createElement('picture')
   const image=new Image()
   image.alt=''
   image.fetchPriority=i===0?'high':'low'
   const wide={'1.webp':'campaign-1.webp','2.webp':'campaign-2.webp'}[src]
   if(wide){
    const source=document.createElement('source')
    source.media='(min-aspect-ratio: 1/1)'
    source.srcset=wide
    picture.append(source)
    image.onerror=()=>{image.onerror=null;source.remove();image.src=src}
   }
   picture.className='campaign-frame'
   picture.classList.toggle('editorial',!!wide||src==='hero.webp')
   if(wide)picture.classList.add('portrait-source')
   picture.append(image)
   campaign.append(picture)
   const pick=document.createElement('button')
   const thumbnail=new Image()
   thumbnail.alt=''
   thumbnail.src=src
   pick.append(thumbnail)
   pick.onclick=()=>hero(i)
   campaign.querySelector('.campaign-picks').append(pick)
   image.src=src
  })
 }
 slide=(n+banners.length)%banners.length
 const banner=banners[slide]
 campaign.querySelectorAll('picture').forEach((el,i)=>el.classList.toggle('current',slide===i))
 campaign.querySelectorAll('.campaign-picks button').forEach((button,i)=>{
  button.setAttribute('aria-label',banners[i][+ar])
  button.setAttribute('aria-pressed',String(i===slide))
 })
 $('#edition').textContent=config.season[+ar]
 const headline=$('h1'),title=banner[+ar].trim()
 headline.textContent=title
 const split=title.lastIndexOf(' ')
 if(!ar&&split>0&&title.length<34){
  const accent=document.createElement('em')
  accent.textContent=title.slice(split+1)
  headline.replaceChildren(title.slice(0,split)+' ',accent)
 }
 $('#num').textContent=String(slide+1).padStart(2,'0')
 campaign.style.setProperty('--x',slide*100+'%');campaign.style.setProperty('--segment',100/banners.length+'%');campaign.querySelector('.meter').lastChild.nodeValue=String(banners.length).padStart(2,'0');campaign.querySelector('.controls').hidden=banners.length===1;campaign.querySelector('.campaign-picks').hidden=banners.length===1;campaign.querySelector('.meter').hidden=banners.length===1
 const target=banner[3]
 $('.cta').onclick=e=>{e.preventDefault();if(visible(target))detail(target);else choose(-1)}
 $('.cta span').textContent=visible(target)?t('Shop the look','تسوّقي الإطلالة'):config.labels[3][+ar]
 $('#next').setAttribute('aria-label',t('Next','التالي'))
 $('#prev').setAttribute('aria-label',t('Previous','السابق'))
 if(!motionPref.matches)campaign.firstElementChild.animate([{opacity:0,transform:'translateY(14px)'},{opacity:1,transform:'translateY(0)'}],{duration:560,easing:'ease-out'})
 schedule()
}

$('#next').onclick=()=>hero(slide+1)
$('#prev').onclick=()=>hero(slide-1)
function availableSizes(i){
 if(sold(i))return t("Sold Out","نفدت الكمية")
 const sizes=config.products[i].sizes.filter(v=>v.stock>0).map(v=>v.size)
 return sizes.length?sizes.join('   ·   '):t('Sold out','نفدت الكمية')
}
function cards(list){
 return list.map(i=>`<div class="card"><button class="item" onclick="detail(${i})"><div class="photo">${ribbon(i)}<img src="${photo(i)}" alt=""></div><span class="item-caption"><b>${nameOf(i)}</b><span class="price">${retail(i)}</span></span><span class="available-sizes" dir="auto">${availableSizes(i)}</span></button><button aria-label="Wishlist" class="heart ${fav.includes(i)?'on':''}" onclick="favorite(${i})">${heart}</button></div>`).join('')||t('No items here yet.','مفيش قطع هنا حالياً.')
}

function refresh(){
 $('#categories').innerHTML=[-1,...categories].map(i=>`<button aria-pressed="${i<0?shown.length===ids.length:shown.length<ids.length&&shown[0]===i}" onclick="choose(${i})">${i<0?t('All','الكل'):items[i][3+Number(ar)]}</button>`).join('')
 groupButtons();$('#grid').innerHTML=cards(shown)
 $('#saved').innerHTML=heart+'<span id="wishCount">'+(fav.length||'')+'</span>'
 $('#saved').classList.toggle('on',!!fav.length)
 $('#count').textContent=cart.reduce((a,b)=>a+b.qty,0)||''
 localStorage.basket=JSON.stringify(cart)
 localStorage.favorites=JSON.stringify(fav)
 window.updateRacks?.()
}
function favorite(i){
 fav=fav.includes(i)?fav.filter(j=>j!==i):fav.concat(i)
 refresh()
 if(dialog.open)$('#saved').click()
}
$('#saved').onclick=()=>show(t('Wishlist','المفضلة'),cards(fav))
$('#search').onclick=()=>{
 show(t('Search','بحث'),'<input type="search" placeholder="'+t('Search pieces','ابحثي عن قطعة')+'"><div id="results">'+cards(ids)+'</div>')
 $('article input').oninput=e=>$('#results').innerHTML=cards(ids.filter(i=>items[i].join(' ').toLowerCase().includes(e.target.value.toLowerCase().trim())))
 $('article input').focus()
}
function choose(i){
 groupIndex=-1
 shown=i<0?ids:ids.filter(j=>items[j][3]===items[i][3])
 refresh()
 dialog.close()
 $('#new').scrollIntoView()
}
$('#shop').onclick=$('#menu').onclick=()=>show(t('Shop','تسوّقي'),[-1,...categories].map(i=>`<button class="line" onclick="choose(${i})">${i<0?t('All pieces','كل القطع'):items[i][3+Number(ar)]} ↗</button>`).join(''))
$('#filter').onclick=()=>{
 $('#shop').click()
 body.insertAdjacentHTML('beforeend','<button class="line" onclick="sortByPrice(1)">'+t('Price ↑','السعر ↑')+'</button><button class="line" onclick="sortByPrice(-1)">'+t('Price ↓','السعر ↓')+'</button>')
}
function sortByPrice(dir){shown=[...shown].sort((a,b)=>dir*(items[a][2]-items[b][2]));refresh();dialog.close()}
$('#looks').onclick=()=>show(t('Lookbook','الإطلالات'),cards(ids))
const guide=()=>config.faq[0][2+Number(ar)]
const fold=(title,copy)=>`<details><summary>${title}</summary><p>${copy}</p></details>`
$('#pair').onclick=()=>show(config.labels[7][+ar],cards(config.pair.filter(visible)))
function detail(i){
 show(nameOf(i),`<div class="detailPhoto">${ribbon(i)}<img class="mainPhoto" src="${photo(i)}" alt=""></div><div class="row">${retail(i)}<button class="wish ${fav.includes(i)?'on':''}" aria-label="Wishlist">${heart}</button></div><p>${!sold(i)?t('Select size','اختاري المقاس'):t('Sold out','نفدت الكمية')}</p>${config.products[i].sizes.map(({size:s})=>'<button class="size" '+(left(i,s)>0?'':'disabled')+'>'+s+'</button>').join('')}<button id="add" class="dark" disabled>${t('Add to bag','أضيفي للحقيبة')}</button>`)
 gallery(i)
 $('.wish').closest('.row').insertAdjacentHTML('afterend',`<p><b>${pieces[i][+ar]}</b> · <bdi>${config.products[i].sku}</bdi></p><p>${pieces[i][2+Number(ar)]}</p>`+fold(t('Size guide','دليل المقاسات'),guide()))
 body.insertAdjacentHTML('beforeend',fold(t('Ordering & delivery','الطلب والتوصيل'),notice()))
 $('.wish').onclick=()=>{dialog.close();favorite(i);detail(i)}
 document.querySelectorAll('.size').forEach(b=>b.onclick=()=>{
 $('.size.active')?.classList.remove('active')
 b.classList.add('active')
 $('#add').disabled=false
 $('#add').onclick=()=>{
 if(addUnit(i,b.textContent))basket()
 }
 })
}
const total=()=>price(cart.reduce((sum,x)=>sum+items[x.i][2]*x.qty,config.shipping))
function change(j,n){if(n>0&&left(cart[j].i,cart[j].size)<=0)return;cart[j].qty+=n;if(!cart[j].qty)cart.splice(j,1);basket()}
function addUnit(i,size){
 if(!visible(i)||sold(i)||left(i,size)<=0)return false
 const entry=cart.find(x=>x.i===i&&x.size===size)
 if(entry)entry.qty++;else cart.push({i,size,qty:1})
 return true
}
function basket(){
 refresh()
 show(t('Shopping bag','حقيبة التسوق'),cart.length?cart.map(({i,size,qty},j)=>`<div class="row"><img src="${photo(i)}" alt=""><div class="grow">${nameOf(i)} · ${size}<br>${price(items[i][2]*qty)}</div><button onclick="change(${j},-1)">−</button>${qty}<button ${left(i,size)<=0?"disabled":""} onclick="change(${j},1)">+</button></div>`).join('')+'<p>'+t('Shipping','الشحن')+' · '+price(config.shipping)+'</p><button class="dark" '+(config.accept?'':'disabled')+' onclick="checkout()">'+(config.accept?t('Checkout','إتمام الطلب'):t('Orders paused','الطلبات متوقفة'))+' · '+total()+'</button>':t('Your bag is empty.','الحقيبة فاضية.'))
}
$('#bag').onclick=basket
const notice=()=>config.policy[+ar]+' '+config.contact+' '+t('Preview only. Sample prices and sizes. Test orders stay on this computer. No payment or delivery.','نسخة تجريبية. الأسعار والمقاسات للتجربة. الطلبات محفوظة على الجهاز فقط بدون دفع أو شحن.')
$('#info').onclick=()=>show(t('Ordering','الطلب'),notice())
function checkout(){
 show(t('Checkout','إتمام الطلب'),`<p>${notice()}</p><form><label>${t('Full name','الاسم')}<input required name="customer"></label><label>${t('Phone','الموبايل')}<input type="tel" required name="phone" pattern="01[0125][0-9]{8}" placeholder="01XXXXXXXXX"></label><label>${t('Second phone (optional)','موبايل إضافي (اختياري)')}<input type="tel" name="phone2" pattern="01[0125][0-9]{8}" placeholder="01XXXXXXXXX"></label><label>${t('Delivery address','العنوان')}<input name="address" required></label><button class="dark">${t('Test order','طلب تجريبي')} · ${total()}</button><output></output></form>`)
 $('article form').onsubmit=async e=>{
 e.preventDefault()
 $('article form button').disabled=true
 try{
 let res=await fetch('/orders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...Object.fromEntries(new FormData(e.target)),cart,version:config.version})})
 if(res.status===409){$('article output').textContent=t('Prices or stock changed. Refresh and check your bag.','اتغير السعر أو المخزون. حدّثي الصفحة وراجعي الحقيبة.');return}if(!res.ok)throw Error()
 const {id,version}=await res.json();config.version=version;for(const x of cart)config.products[x.i].sizes.find(v=>v.size===x.size).stock-=x.qty
 cart=[];render();show(t('Test order saved','تم حفظ الطلب التجريبي'),'#'+id)
 }catch{if($('article output')){$('article output').textContent=t('Check details and try again','راجعي البيانات وحاولي تاني');$('article form button').disabled=false}}
 }
}
// Sample quotes are displayed only until the first review list is saved.
function movingStrip(products){
 const prefix=products?'#collection':'#review'
 const section=$(products?'#collectionStrip':'#reviews'),windowBox=$(prefix+'Window'),track=$(prefix+'Track')
 let moved=false,keyboardFocus=false
 const motion=matchMedia('(prefers-reduced-motion: reduce)')
 const preview=[
  ['The coat looks just like the photos. I love how the belt shapes the waist.','المعطف طلع زي الصور بالضبط، والحزام بيظبط شكل الوسط.'],
  ['The ivory sweater and blue shirt look lovely together.','جرّبت البلوفر العاجي فوق القميص السماوي، والتنسيق طلع حلو جدًا.'],
  ['I liked being able to see the available sizes before adding an item.','عجبني إني شفت المقاسات المتاحة قبل ما أضيف القطعة للحقيبة.'],
  ['The jacket works with jeans and with a dress.','الجاكيت نفع معايا على الجينز وعلى الفستان كمان.']
 ]
 let frame=0,offset=0,span=0,last=0,remaining=0,drag=null,hover=false,paused=motion.matches,visible=false
 const toggle=$(prefix+'Play')
 function draw(){
  if(!span)return
  offset=((offset%span)+span)%span
  track.style.transform='translate3d('+(-offset)+'px,0,0)'
 }
 function tick(now){
  frame=0
  const dt=last?Math.min(now-last,48):0
  last=now
  if(remaining){
   const step=motion.matches?remaining:remaining*(1-Math.exp(-dt/85))
   offset+=step;remaining-=step
   if(Math.abs(remaining)<.2){offset+=remaining;remaining=0}
  }else offset+=dt*(products ? .058:.042)
  draw();run()
 }
 function run(){
  if(!visible||!span||drag||(!remaining&&(paused||hover||keyboardFocus||dialog.open))){
   cancelAnimationFrame(frame);frame=0;last=0;return
  }
  if(!frame)frame=requestAnimationFrame(tick)
 }
 function layout(){
  const group=track.firstElementChild
  if(!group)return
  span=group.getBoundingClientRect().width
  if(!span)return
  const copies=Math.ceil(windowBox.clientWidth/span)+1
  while(track.children.length>copies)track.lastElementChild.remove()
  while(track.children.length<copies){
   const copy=group.cloneNode(true)
   copy.setAttribute('aria-hidden','true')
   copy.querySelectorAll('button').forEach(button=>button.tabIndex=-1)
   track.append(copy)
  }
  draw();run()
 }
 function advance(sign){
  const first=track.firstElementChild?.firstElementChild
  if(!first)return
  remaining=sign*(first.offsetWidth+20)
  run()
 }
 function label(){
  toggle.textContent=paused?'▷':'Ⅱ'
  toggle.setAttribute('aria-label',products?(paused?t('Play products','تشغيل المنتجات'):t('Pause products','إيقاف المنتجات')):paused?t('Play reviews','تشغيل الآراء'):t('Pause reviews','إيقاف الحركة'))
 }
 toggle.onclick=()=>{paused=!paused;label();run()}
 $(prefix+'Left').onclick=()=>advance(-1)
 $(prefix+'Right').onclick=()=>advance(1)
 motion.addEventListener('change',()=>{paused=motion.matches;label();run()})
 new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;run()}).observe(section)
 new ResizeObserver(layout).observe(windowBox)
 windowBox.onpointerenter=e=>{if(e.pointerType==='mouse'){hover=true;run()}}
 windowBox.onpointerleave=()=>{hover=false;run()}
 windowBox.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return
  moved=false
  ;(e.target.closest('button')||windowBox).setPointerCapture(e.pointerId)
  drag={id:e.pointerId,x:e.clientX,start:offset}
  remaining=0;run()
 }
 windowBox.onpointermove=e=>{
  if(drag?.id!==e.pointerId)return
  if(!moved&&Math.abs(drag.x-e.clientX)<5)return
  moved=true
  offset=drag.start+drag.x-e.clientX;draw()
 }
 windowBox.onlostpointercapture=e=>{
  if(drag?.id===e.pointerId){drag=null;run()}
 }
 dialog.addEventListener('close',run)
 if(products){
  windowBox.onclick=e=>{
   const button=e.target.closest('[data-product]')
   if(button&&(!moved||!e.detail))detail(Number(button.dataset.product))
  }
  windowBox.onfocusin=e=>{
   if(!e.target.matches(':focus-visible'))return
   keyboardFocus=true;run()
   windowBox.scrollLeft=0
   offset=e.target.offsetLeft;draw()
  }
  windowBox.onfocusout=()=>{keyboardFocus=false;run()}
 }
 return function renderStrip(){
  $(prefix+'Left').setAttribute('aria-label',t('Move left','تحريك لليسار'))
  $(prefix+'Right').setAttribute('aria-label',t('Move right','تحريك لليمين'))
  label()
  if(products){
   section.hidden=!ids.length
   if(!ids.length)return
   $('#collectionTitle').textContent=t('The full collection','كل المنتجات')
   const group=document.createElement('div')
   for(const i of ids){
    const button=document.createElement('button')
    button.dataset.product=i
    button.dir=ar?'rtl':'ltr'
    button.innerHTML='<span><img draggable="false" alt=""></span><b></b><em></em><small></small>'
    const img=button.querySelector('img')
    const cutout=/^[0-3]\.webp$/.test(photo(i))
    if(cutout)img.className='cutout'
    img.loading='lazy'
    img.src=cutout?'hanger-'+photo(i):photo(i)
    button.querySelector('b').textContent=config.brand
    button.querySelector('em').textContent=nameOf(i)
    button.querySelector('small').innerHTML=retail(i);button.querySelector('span').insertAdjacentHTML('beforeend',ribbon(i))
    group.append(button)
   }
   track.replaceChildren(group)
   offset=0;remaining=0;layout()
   if(location.hash==='#collectionStrip'&&window.scrollY===0)requestAnimationFrame(()=>section.scrollIntoView({behavior:'instant'}))
   return
  }
  const demo=config.reviews===undefined
  const rows=demo?preview.map((copy,i)=>({copy,rating:i===2?4:5,name:t('Example ','مثال ')+(i+1)})):config.reviews
  section.hidden=!rows.length
  if(!rows.length)return
  $('#reviewTitle').textContent=t('Customer reviews','آراء العميلات')
  $('#reviewNote').textContent=demo?t('Preview only · Sample reviews','للمعاينة فقط · آراء تجريبية'):''
  $('#reviewNote').hidden=!demo
  const group=document.createElement('div')
  for(const row of rows){
   const item=document.createElement('figure')
   item.dir=ar?'rtl':'ltr'
   item.innerHTML='<div><bdi></bdi><span dir="ltr"></span></div><blockquote dir="auto"></blockquote>'
   item.querySelector('bdi').textContent=row.name
   const stars=item.querySelector('span')
   stars.textContent='★'.repeat(row.rating)+'☆'.repeat(5-row.rating)
   stars.setAttribute('aria-label',row.rating+' / 5')
   item.querySelector('blockquote').textContent=row.copy[+ar]||row.copy[+!ar]
   group.append(item)
  }
  track.replaceChildren(group)
  if(location.hash==='#reviews'&&window.scrollY===0)requestAnimationFrame(()=>section.scrollIntoView({behavior:'instant'}))
  offset=0;remaining=0;layout()
 }
}
const feedbackStrip=movingStrip(false),productStrip=movingStrip(true)

function render(){
 $('#adminLink').textContent=t('Admin','إدارة المتجر')
 $('#answers').innerHTML=config.faq.map((f,i)=>fold(f[+ar],f[2+Number(ar)]+(i===3?' '+notice():''))).join('')
 document.documentElement.dir=ar?'rtl':'ltr'
 document.documentElement.lang=ar?'ar':'en'
 $('#language').textContent=ar?'EN':'عربي'
 document.querySelectorAll('[data-ar]').forEach((el,i)=>el.textContent=config.labels[i][+ar])
 renderBars();hero(slide);refresh();productStrip();feedbackStrip();customStore()
}
$('#language').onclick=()=>{ar=!ar;localStorage.lang=ar?'ar':'en';render()}

async function loadShop(){
 config=await (await fetch('/api/shop')).json()
 ar=(localStorage.lang||config.language)==='ar'
 items=config.products.map(p=>p&&p.item.map((v,k)=>k===2?p.salePrice??v:v))
 pieces=config.products.map(p=>p?.piece)
 ids=config.products.flatMap((p,i)=>p?.active?[i]:[])
 categories=ids.filter((i,k)=>ids.findIndex(j=>items[j][3]===items[i][3])===k)
 shown=ids
 fav=fav.filter(visible)
 cart=cart.filter(x=>visible(x.i)&&stock(x.i,x.size)&&Number.isInteger(x.qty)&&x.qty>0)
 cart.forEach(x=>x.qty=Math.min(x.qty,stock(x.i,x.size)))
 document.title=config.brand
 document.querySelectorAll('.logo img').forEach(el=>{el.src=config.logo;el.alt=config.brand})
 $('link[rel=icon]').href=config.logo
 const [header,footer,bg,rose,cta,ink,story]=config.theme
 const [r,g,b]=cta.slice(1).match(/../g).map(x=>parseInt(x,16))
 document.documentElement.style.setProperty('--cta-ink',.299*r+.587*g+.114*b>150?'#38252a':'#faf6f1')
 Object.entries({'--petal':bg,'--rose':rose,'--ink':ink}).forEach(([k,v])=>document.documentElement.style.setProperty(k,v))
 for(const [selector,color] of Object.entries({header,footer,'.cta':cta,'#story':story}))$(selector).style.backgroundColor=color
 const pair=config.pair.filter(visible)
 $('#story').style.display=config.story&&pair.length===2?'':'none'
 $('footer a[href="#story"]').hidden=!config.story||pair.length!==2
 document.querySelectorAll('.pair img').forEach((el,i)=>{if(pair[i]!=null)el.src=photo(pair[i])})
 $('#contactText').textContent=config.contact
 render()
}
loadShop().catch(()=>{$('#grid').textContent='تعذر تحميل المتجر. أعيدي تحميل الصفحة.'})




const collections=$('.collectionMenu')
document.addEventListener('click',e=>{
 if(!e.target.closest('.collectionMenu summary'))collections.open=false
})
document.addEventListener('keydown',e=>{if(e.key==='Escape')collections.open=false})
$('#topSearch').onsubmit=e=>{
 e.preventDefault()
 const query=$('#topSearch input').value
 $('#search').click()
 const box=$('article input')
 box.value=query
 box.dispatchEvent(new Event('input'))
}
function renderBars(){
 document.querySelectorAll('.pair button').forEach((button,index)=>{
  const id=config.pair[index]
  if(!visible(id))return
  button.setAttribute('aria-label',nameOf(id))
  button.onclick=()=>detail(id)
 })
 $('#homeNav').textContent=t('Home','الرئيسية')
 $('.collectionMenu summary').textContent=t('Collections','المجموعات')
 $('#contactNav').textContent=t('Contact','تواصل معنا')
 $('#storyNav').textContent=t('Styling','تنسيقات')
 $('#storyNav').hidden=$('footer a[href="#story"]').hidden
 $('#reviewsLink').hidden=config.reviews?.length===0
 $('#reviewsLink').textContent=t('Reviews','آراء العميلات')
 $('#topSearch input').placeholder=t('Search for your favorite style…','ابحثي عن إطلالتك المفضّلة…')
 $('#topSearch input').setAttribute('aria-label',t('Search products','بحث عن منتج'))
 $('#topSearch button').setAttribute('aria-label',t('Search','بحث'))
 $('#country').title=t('Egypt','مصر')
 const [red,green,blue]=config.theme[0].slice(1).match(/../g).map(v=>parseInt(v,16))
 $('.mast').classList.toggle('dark-header',red*.299+green*.587+blue*.114<135)
 const region=t('Egypt','مصر')
 $('#country span').textContent=$('#market span').textContent=region
 $('#country').onclick=$('#market').onclick=()=>{
  show(region,'<p>'+t('Region · Egypt','الدولة · مصر')+'</p><p>'+t('Currency · Egyptian pound (EGP)','العملة · الجنيه المصري')+'</p><button class="line" id="changeLang">'+t('العربية','English')+'</button>')
  $('#changeLang').onclick=()=>{dialog.close();$('#language').click()}
 }
 $('#search span').textContent=t('Search','بحث')
 $('#newsLink span').textContent=t('Newsletter','النشرة البريدية')
 $('#myShop').setAttribute('aria-label',t('My shopping','تسوّقي'))
 $('#myShop').onclick=()=>{
  show(t('My shopping','تسوّقي'),'<button class="line" id="myFav">'+t('Wishlist','المفضلة')+' · '+fav.length+'</button><button class="line" id="myBag">'+t('Shopping bag','حقيبة التسوق')+' · '+(cart.reduce((n,x)=>n+x.qty,0))+'</button>')
  $('#myFav').onclick=()=>$('#saved').click()
  $('#myBag').onclick=basket
 }
 $('#newAll').onclick=()=>choose(-1)
 $('#priceLink').textContent=t('Best Price','أفضل الأسعار')
 $('#priceLink').hidden=$('#allLink').hidden=!ids.length
 $('#allLink').textContent=t('All products','كل المنتجات')
 $('#deptItems').replaceChildren(...categories.map(i=>{
  const button=document.createElement('button')
  button.textContent=category(i)
  button.onclick=()=>choose(i)
  return button
 }))
 $('.newsCopy h2').textContent=t('Be the first to know','كوني أول من يعرف')
 $('.newsCopy p').textContent=t('Sign up for new arrivals, collection launches and styling ideas from Queen L.','اشتركي في نشرة كوين إل لتصلكِ أحدث القطع والمجموعات وأفكار تنسيق الإطلالات.')
 $('.newsCopy summary').textContent=t('What will I receive?','ماذا سيصلني؟')
 $('.newsCopy details p').textContent=t('We will share new collections and ways to wear them. Sign-up is open, but emails are not being sent yet.','هنشارككِ أخبار المجموعات الجديدة وطرق تنسيقها. التسجيل متاح حاليًا، وإرسال النشرة لم يبدأ بعد.')
 $('#joinList input').setAttribute('aria-label',t('Email address','البريد الإلكتروني'))
 $('#joinList button').textContent=t('Sign Up','اشتراك')
 $('#newsStatus').textContent=''
 $('.care h3').textContent=t('Need help?','محتاجة مساعدة؟')
 $('#careText').textContent=t('For questions about sizing and orders, visit','للاستفسار عن المقاسات والطلبات، زوري')
 $('#careLink').textContent=t('Customer Care','خدمة العملاء')
 $('.care h3:last-of-type').textContent=t('Location','الدولة')
 const networks=$('#networks')
 networks.replaceChildren()
 const icons=[
  ['YouTube','<rect x="0" y="3.5" width="24" height="17" rx="4.5"/><path fill="white" d="M10 8.5v7l6-3.5z"/>'],
  ['Facebook','<circle cx="12" cy="12" r="11"/><path fill="white" d="M13.7 23v-8h2.7l.5-3.2h-3.2v-2c0-1 .4-1.8 1.9-1.8H17V5.2c-.6-.1-1.5-.2-2.5-.2-2.7 0-4.3 1.6-4.3 4.5v2.3H7.4V15h2.8v8z"/>'],
  ['X','<path fill-rule="evenodd" d="M1 1h6.7l5.7 7.6L20 1h2.8l-8.1 9.3L23.8 23H17l-6.1-8.4L3.5 23H.7l8.9-10.1ZM5 3l13 18h2L6.8 3Z"/>'],
  ['Instagram','<g fill="none" stroke="currentColor" stroke-width="2.1"><rect x="2" y="2" width="20" height="20" rx="5.5"/><circle cx="12" cy="12" r="4.7"/></g><circle cx="17.9" cy="6.2" r="1.35"/>']
 ]
 icons.forEach(([name,icon],i)=>{
  const href=config.social?.[i]
  const linked=href?.startsWith('https://')
  const el=document.createElement(linked?'a':'span')
  if(linked){el.href=href;el.target='_blank';el.rel='noopener noreferrer'}
  else el.setAttribute('role','img')
  el.title=linked?name:name+t(' · Link not available yet',' · الرابط غير متاح حاليًا')
  el.setAttribute('aria-label',el.title)
  el.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24">'+icon+'</svg>'
  networks.append(el)
 })
 networks.hidden=!networks.children.length
}
$('#joinList').onsubmit=async e=>{
 e.preventDefault()
 const form=e.currentTarget,button=form.querySelector('button')
 button.disabled=true
 try{
  const res=await fetch('/api/subscribe',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:form.email.value})})
  if(!res.ok)throw Error()
  form.reset()
  $('#newsStatus').textContent=t('Your email is on the list.','تم تسجيل بريدك في القائمة.')
 }catch{$('#newsStatus').textContent=t('Check your email address and try again.','راجعي البريد الإلكتروني وحاولي مرة أخرى.')}
 finally{button.disabled=false}
}


