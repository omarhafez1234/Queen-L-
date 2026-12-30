// Storefront presentation of server-priced items and admin-created sections.
const sold=i=>config.products[i].soldOut||!config.products[i].sizes.some(x=>x.stock>0)
const localized=a=>a?.[+ar]||a?.[+!ar]||''
let groupIndex=-1
function retail(i){
 const p=config.products[i]
 return (p.discount?'<del>'+price(p.item[2])+'</del> ':'')+'<bdi>'+price(items[i][2])+'</bdi>'
}
function ribbon(i){
 const p=config.products[i]
 return sold(i)?'<span class="flag gone">'+t('Sold Out','نفدت الكمية')+'</span>':p.discount?'<span class="flag" dir="ltr">−'+p.discount+'%</span>':''
}
function gallery(i){
 const p=config.products[i]
 if(p.gallery?.length){
  const list=document.createElement('div')
  list.className='galleryList'
  for(const src of [p.image,...p.gallery]){
   const btn=document.createElement('button'),img=new Image()
   img.src=src;img.alt=nameOf(i)
   btn.append(img);btn.onclick=()=>body.querySelector('.mainPhoto').src=src
   list.append(btn)
  }
  body.querySelector('.detailPhoto').after(list)
 }
}
function selectGroup(k){
 groupIndex=k
 shown=config.groups[k].ids.filter(visible)
 refresh();dialog.close();$('#new').scrollIntoView()
}
function groupButtons(){
 const groupList=config.groups||[]
 for(const box of [$('#categories'),$('#deptItems'),$('#customNav')]){
  box.querySelectorAll('.extraGroup').forEach(el=>el.remove())
  groupList.forEach((g,i)=>{
   if(!g.active||!g.ids.some(visible))return
   const button=document.createElement('button')
   button.className='extraGroup';button.textContent=localized(g.title)
   button.onclick=()=>selectGroup(i)
   button.setAttribute('aria-pressed',String(i===groupIndex));box.append(button)
  })
 }
 if(groupIndex!==-1)$('#categories').querySelectorAll('button:not(.extraGroup)').forEach(el=>el.setAttribute('aria-pressed','false'))
 $('#customNav').hidden=!$('#customNav').childElementCount
}
function customStore(){
 const links=$('#footerLinks')
 links.replaceChildren()
 for(const l of config.links||[]){
  if(!l.active)continue
  const a=document.createElement('a')
  a.href=l.url;a.textContent=localized(l.title)
  if(l.url.startsWith('https:')){a.target='_blank';a.rel='noopener noreferrer'}
  links.append(a)
 }
 links.hidden=!links.childElementCount
 const extra=$('#extraContent')
 extra.replaceChildren()
 for(const block of config.blocks||[]){
  if(!block.active)continue
  const el=document.createElement('section'),title=document.createElement('h2'),copy=document.createElement('p')
  title.textContent=localized(block.title);copy.textContent=localized(block.copy)
  if(block.image){const image=new Image();image.loading='lazy';image.alt='';image.src=block.image;el.append(image)}
  el.append(title)
  if(copy.textContent)el.append(copy)
  const members=block.ids.filter(visible)
  if(members.length){const grid=document.createElement('div');grid.className='merchGrid';grid.innerHTML=cards(members);el.append(grid)}
  extra.append(el)
 }
 const hide=config.hiddenSections||[]
 for(const k of hide){
  const target=k==='hero'?$('.hero'):document.getElementById(k)
  if(target)target.hidden=true
  for(const a of document.querySelectorAll('a[href]'))if(a.hash==='#'+k)a.hidden=true
 }
 if(hide.includes('hero')){paused=true;clearTimeout(timer)}
 const extraSelectors={newsTitle:'.newsCopy h2',newsText:'.newsCopy p',careTitle:'.care h3',signup:'#joinList button',collectionsTitle:'.collectionMenu summary',bestPrice:'.rack:first-child .rail-title strong',bestSeller:'.rack:last-child .rail-title strong'}
 for(const [key,pair] of Object.entries(config.captions||{})){
  const el=Object.hasOwn(extraSelectors,key)?$(extraSelectors[key]):document.getElementById(key)
  if(el&&localized(pair))el.textContent=localized(pair)
 }
}

