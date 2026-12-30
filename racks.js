// Circular rails share a single inline fitting card. All stock and bag operations use store.js.
;(() => {
 const section=document.getElementById('racks')
 const rails=section.querySelector('.rails'),card=section.querySelector('.rack-card')
 const reduce=matchMedia('(prefers-reduced-motion: reduce)')
 const tau=Math.PI*2
 const cards=new Map()
 let activeSide=0,demoSales=false,racks=[],selected=null,preview=null,current=null,size='',language,frame=0,last=0,inView=false

 function metal(n){
  const id='chrome'+n
  return `<svg class="hardware" viewBox="0 0 420 342" aria-hidden="true">
   <defs>
    <linearGradient id="${id}"><stop stop-color="#925121"/><stop offset=".18" stop-color="#fff2bb"/><stop offset=".32" stop-color="#d58b38"/><stop offset=".55" stop-color="#ffda88"/><stop offset=".76" stop-color="#fff"/><stop offset="1" stop-color="#a65915"/></linearGradient>
    <radialGradient id="shade${n}"><stop stop-color="#51343b" stop-opacity=".22"/><stop offset="1" stop-color="#51343b" stop-opacity="0"/></radialGradient>
   </defs>
   <ellipse cx="210" cy="309" rx="191" ry="30" fill="url(#shade${n})"/>
   <g stroke-linecap="round" stroke-linejoin="round" fill="none">
   <path d="M77 52a133 30 0 0 1 266 0" stroke="#a55c22" stroke-width="6"/>
   <path d="M77 51a133 30 0 0 1 266 0" stroke="url(#${id})" stroke-width="4"/>
   </g>
  </svg>
  <svg class="hardware pole" viewBox="0 0 420 342" aria-hidden="true">
   <g stroke-linecap="round" fill="none">
   <path d="M80 306a130 19 0 1 0 260 0a130 19 0 1 0-260 0M210 306V287M210 293V49M78 52H342M210 49V22" stroke="#a05e20" stroke-width="7"/>
   <path d="M80 305a130 19 0 1 0 260 0a130 19 0 1 0-260 0M210 305V287M78 51H342M210 49V22" stroke="url(#${id})" stroke-width="5"/>
   <circle cx="210" cy="13" r="7" fill="url(#${id})"/><path d="M210 17V26" stroke="url(#${id})" stroke-width="5"/><rect x="204" y="46" width="12" height="250" rx="4" fill="url(#${id})"/>
   <path d="M77 52a133 30 0 0 0 266 0" stroke="#a05e20" stroke-width="7"/>
   <path d="M77 51a133 30 0 0 0 266 0" stroke="url(#${id})" stroke-width="5"/>
   <path d="M77 50a133 30 0 0 0 266 0" stroke="#fff" stroke-width="1"/>
   </g>
  </svg>`
 }
 function paint(r){
  // Perspective projection of equidistant hooks, with depth sorting around the centre post.
  r.nodes.forEach((node,k)=>{
   const a=r.angle+k*r.step,z=Math.cos(a),scale=1/(1-.19*z)
   const x=210+131*Math.sin(a)*scale,y=46+29*z*scale
   const front=node===preview||node===selected
   const offset='translate3d('+x*r.unit+'px,'+(y-3*scale)*r.unit+'px,0)'
   node.style.zIndex=node===preview?115:front?110:Math.round(50+z*45)
   node.style.transform=offset+' translateX(-50%) scale('+scale+') rotateY('+(Math.sin(a)*42)+'deg)'
   node.style.opacity=front?'1':z<-.45?'.87':'1'
   node.classList.toggle('forward',front)
   if(node.getAttribute('aria-pressed')!==String(node===selected))node.setAttribute('aria-pressed',String(node===selected))
  })
 }
 function animate(now){
  frame=0
  const dt=last?Math.min(50,now-last):0
  last=now
  for(const r of racks){
   const idle=!r.drag&&!r.paused&&!r.nodes.includes(selected)&&!r.nodes.includes(preview)
   if(r.turn){
    const step=reduce.matches?r.turn:r.turn*(1-Math.exp(-dt/72))
    r.angle+=step;r.turn-=step
    if(Math.abs(r.turn)<.001){r.angle+=r.turn;r.turn=0;showFront(r)}
    paint(r)
   }else if(idle&&!reduce.matches){
    r.angle+=dt*r.speed
    paint(r)
   }
  }
  if(inView&&racks.some(r=>r.turn||(!reduce.matches&&!r.paused&&!r.drag&&!r.nodes.includes(selected)&&!r.nodes.includes(preview))))frame=requestAnimationFrame(animate)
 }
 function start(){
  if(!frame&&inView){last=0;frame=requestAnimationFrame(animate)}
 }
 function sync(){
  start()
  for(const r of racks){
   paint(r)
   const stopped=r.paused||r.nodes.includes(selected)
   r.play.textContent=stopped?'▷':'Ⅱ'
   r.play.setAttribute('aria-label',stopped?t('Resume rotation','تشغيل الدوران'):t('Pause rotation','إيقاف الدوران'))
   r.play.hidden=reduce.matches
  }
 }
 function inspect(node){
  preview=node
  sync()
  const target=preview||selected
  if(target)showItem(Number(target.dataset.id),false,+target.dataset.rail)
 }
 function showFront(r){
  if(selected||preview)return
  const k=Math.round(-r.angle/r.step)
  const node=r.nodes[((k%r.nodes.length)+r.nodes.length)%r.nodes.length]
  showItem(Number(node.dataset.id),false,+node.dataset.rail)
 }
 function unlock(r){
  if(r.nodes.includes(selected))selected=null
  if(r.nodes.includes(preview))preview=null
 }
 function createRack(list,n){
  const group=document.createElement('div')
  group.className='rack'
  group.innerHTML='<div class="orbit">'+metal(n)+'</div><div class="rack-controls"><button>←</button><button>Ⅱ</button><button>→</button></div>'
  rails.append(group)
  const stage=group.firstElementChild
  const [prev,play,next]=group.querySelectorAll('button')
  const count=list.length*Math.ceil(6/list.length)
  const r={nodes:[],angle:n ? .22 : -.18,step:tau/count,speed:n?-.00028:.00024,drag:null,paused:false,turn:0,play,prev,next}
  r.unit=1
  new ResizeObserver(([entry])=>{
   r.unit=entry.contentRect.width/420
   paint(r)
  }).observe(stage)
  for(let k=0;k<count;k++){
   const i=list[k%list.length],node=document.createElement('button')
   node.className='garment'
   node.dataset.id=i;node.dataset.rail=n
   const img=new Image()
   img.alt='';img.draggable=false
   const original=/^[0-3]\.webp$/.test(photo(i))
   img.src=original?'hanger-'+photo(i):photo(i)
   node.classList.toggle('long',photo(i)==='0.webp')
   if(!original)node.classList.add('custom-garment')
   node.append(img)
   node.onpointerenter=e=>{
    if(e.pointerType==='mouse'&&!r.drag&&!r.turn&&!e.buttons)inspect(node)
   }
   node.onpointerleave=()=>{if(preview===node&&!r.drag)inspect(null)}
   node.onfocus=()=>{if(node.matches(':focus-visible'))inspect(node)}
   node.onblur=()=>{if(preview===node)inspect(null)}
   node.onclick=e=>{
    if(e.detail&&r.suppress)return
    selected=node;r.turn=0;preview=null
    showItem(i,false,n);sync()
   }
   stage.append(node);r.nodes.push(node)
  }
  function turn(direction){
   unlock(r);r.turn+=direction*r.step
   sync();start()
  }
  prev.onclick=()=>turn(-1)
  next.onclick=()=>turn(1)
  play.onclick=()=>{
   if(r.nodes.includes(selected)){unlock(r);r.paused=false}
   else r.paused=!r.paused
   sync();start()
  }
  stage.onpointerdown=e=>{
   if(!e.isPrimary||e.button!==0)return
   r.suppress=false;r.turn=0
   r.drag={id:e.pointerId,x:e.clientX,angle:r.angle}
  }
  stage.onpointermove=e=>{
   if(r.drag?.id!==e.pointerId)return
   const dx=e.clientX-r.drag.x
   if(!r.suppress&&Math.abs(dx)<5)return
   if(!r.suppress){
    r.suppress=true;stage.setPointerCapture(e.pointerId)
    unlock(r);sync()
   }
   r.angle=r.drag.angle+dx/stage.clientWidth*4.3
   paint(r)
  }
  stage.onpointerup=stage.onpointercancel=stage.onlostpointercapture=e=>{
   if(r.drag?.id!==e.pointerId)return
   r.drag=null;start()
   if(r.suppress){showFront(r);setTimeout(()=>r.suppress=false,100)}
  }
  stage.addEventListener('pointerleave',e=>{
   if(r.drag&&!stage.hasPointerCapture(e.pointerId)){r.drag=null;start()}
  })
  r.heading=document.createElement('div')
  r.heading.className='rail-title'
  group.prepend(r.heading)
  return r
 }
 function showItem(i,force=false,side=activeSide){
  if(current===i&&!force&&side===activeSide)return
  activeSide=side
  section.dataset.side=side===1?'right':'left'
  racks.forEach((r,k)=>r.play.closest('.rack').classList.toggle('linked',k===side))
  if(!reduce.matches){
   const dx=side===1?1:-1
   const narrow=matchMedia('(max-width: 979px)').matches
   card.getAnimations().forEach(a=>a.cancel())
   card.animate([
    {opacity:.35,transform:'translate('+dx*(narrow?16:36)+'px,'+(narrow?-12:0)+'px) scale(.97)'},
    {opacity:1,transform:'none'}
   ],{duration:215,easing:'cubic-bezier(.2,.75,.3,1)'})
  }
  if(current!==i)size=''
  current=i
  if(cards.has(i)){
   const [img,info]=cards.get(i)
   if(!info.querySelector('.rack-extra').hidden)info.querySelector('.rack-more').click()
   card.replaceChildren(img,info)
   info.scrollTop=0
   syncCard()
   return
  }
  const p=config.products[i]
  const content=document.createElement('div')
  content.className='rack-info';content.dir=ar?'rtl':'ltr'
  content.innerHTML=`<small></small><h3></h3><strong></strong><p class="rack-desc"></p>
   <div class="rack-colour"><i></i><span></span></div>
   <div class="rack-sizes" role="group"></div>
   <div class="rack-actions"><button class="rack-add"></button><button class="rack-wish">${heart}</button></div>
   <button class="rack-more"></button><div class="rack-extra" hidden></div>`
  const get=s=>content.querySelector(s)
  get('small').textContent=config.brand+' · '+category(i)
  get('h3').textContent=nameOf(i)
  get('strong').innerHTML=retail(i)+(p.discount?' <small>−'+p.discount+'%</small>':'')
  get('.rack-desc').textContent=p.piece[2+Number(ar)]
  get('.rack-colour span').textContent=t('Color · ','اللون · ')+p.piece[+ar]
  const swatch={'Espresso brown':'#493025','Ivory':'#f4e8d4','Black':'#1c1a1b','Sky blue':'#a4bce7'}[p.piece[0]]
  if(swatch)get('.rack-colour i').style.backgroundColor=swatch
  else get('.rack-colour i').hidden=true
  get('.rack-sizes').setAttribute('aria-label',t('Select size','اختاري المقاس'))
  for(const v of p.sizes){
   const b=document.createElement('button')
   b.textContent=v.size
   b.onclick=()=>{size=v.size;syncCard()}
   get('.rack-sizes').append(b)
  }
  get('.rack-wish').onclick=()=>favorite(i)
  get('.rack-add').onclick=()=>{
   if(!addUnit(i,size))return
   refresh()
   get('.rack-add').textContent=t('Added to bag ✓','تمت الإضافة للحقيبة ✓')
   setTimeout(()=>{if(content.isConnected)syncCard()},1800)
  }
  const more=get('.rack-more'),extra=get('.rack-extra')
  extra.textContent=p.sku+' · '+guide()+' '+notice()
  more.setAttribute('aria-expanded','false')
  more.textContent=t('View product details','عرض تفاصيل المنتج')
  more.onclick=()=>{
   extra.hidden=!extra.hidden
   more.setAttribute('aria-expanded',String(!extra.hidden))
   more.textContent=extra.hidden?t('View product details','عرض تفاصيل المنتج'):t('Hide details','إخفاء التفاصيل')
   if(!extra.hidden)content.scrollTop=content.scrollHeight
  }
  const image=new Image()
  image.src=photo(i);image.alt=nameOf(i)
  cards.set(i,[image,content])
  card.replaceChildren(image,content)
  syncCard()
 }
 function syncCard(){
  if(current==null)return
  const wish=card.querySelector('.rack-wish'),add=card.querySelector('.rack-add')
  wish.classList.toggle('on',fav.includes(current))
  wish.setAttribute('aria-pressed',String(fav.includes(current)))
  wish.setAttribute('aria-label',t('Wishlist','المفضلة'))
  let available=false
  for(const b of card.querySelectorAll('.rack-sizes button')){
   b.disabled=left(current,b.textContent)<=0
   if(!b.disabled)available=true
   if(b.disabled&&size===b.textContent)size=''
   b.setAttribute('aria-pressed',String(size===b.textContent))
  }
  add.disabled=!size
  add.textContent=sold(current)?t('Sold Out','نفدت الكمية'):!available?t('Unavailable','غير متاح'):size?t('Add to bag','أضيفي للحقيبة'):t('Select size · Add to bag','اختاري المقاس للإضافة')
 }
 window.updateRacks=()=>{
  if(!ids.length)return
  if(!racks.length){
   section.hidden=false
   if(location.hash==='#racks'&&window.scrollY===0)requestAnimationFrame(()=>section.scrollIntoView({behavior:'instant'}))
   const available=ids.filter(i=>!config.products[i].soldOut&&config.products[i].sizes.some(v=>v.stock>0))
   const pool=available.length?available:ids
   const limit=Math.min(6,Math.ceil(pool.length/2))
   const low=[...pool].sort((a,b)=>items[a][2]-items[b][2]).slice(0,limit)
   const sold=(config.bestSellers||[]).filter(i=>pool.includes(i)).slice(0,limit)
   demoSales=!sold.length
   const samples=pool.filter(i=>!low.includes(i)).slice(0,limit)
   racks=[low,sold.length?sold:samples.length?samples:low].map(createRack)
   new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;if(inView)start()}).observe(section)
   reduce.onchange=()=>{sync();start()}
  }
  if(language!==ar){
   language=ar
   cards.clear()
   section.querySelector('h2').textContent=t('The Virtual Boutique','البوتيك الافتراضي')
   racks.forEach((r,n)=>{
    const title=n?'Best Seller':'Best Price'
    const caption=n?(demoSales?t('Preview · No delivered orders yet','معاينة فقط · لا توجد مبيعات مسلّمة'):t('Most units sold','الأكثر مبيعًا')):t('Lowest prices','أقل الأسعار')
    r.heading.innerHTML='<strong>'+title+'</strong><span dir="auto">'+caption+'</span>'
    r.heading.parentElement.setAttribute('role','group')
    r.heading.parentElement.setAttribute('aria-label',title+' · '+caption)
    r.prev.setAttribute('aria-label',t('Rotate left','دوران لليسار')+' '+(n+1))
    r.next.setAttribute('aria-label',t('Rotate right','دوران لليمين')+' '+(n+1))
    r.nodes.forEach(node=>node.setAttribute('aria-label',nameOf(+node.dataset.id)))
   })
   sync();showItem(current??Number(racks[0].nodes[0].dataset.id),true)
  }else syncCard()
 }
})()
