const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const port=Number(process.env.QUEEN_PORT||3020)
const root=port===3020 ? path.join(process.env.LOCALAPPDATA||__dirname,'QueenL','private') : path.join(__dirname,'private/test-'+port)
fs.mkdirSync(root,{recursive:true})
const token=()=>crypto.randomBytes(24).toString('hex')
function write(file,obj){
 const target=path.join(root,file)
 fs.writeFileSync(target+'.tmp',JSON.stringify(obj),{mode:0o600})
 fs.renameSync(target+'.tmp',target)
}
function read(file){return JSON.parse(fs.readFileSync(path.join(root,file),'utf8'))}
function password(pass,salt=token()){return {salt,hash:crypto.scryptSync(pass,salt,64).toString('hex')}}
const initial=path.join(root,'FIRST-LOGIN.txt')
if(!fs.existsSync(path.join(root,'auth.json'))){
 const pass=token().slice(0,18)
 fs.writeFileSync(initial,pass,{mode:0o600})
 write('auth.json',password(pass))
}
const defaults=require('./defaults.json')
if(!fs.existsSync(path.join(root,'state.json'))){
 const legacy=path.join(__dirname,'orders.local.jsonl')
 const orders=port===3020&&fs.existsSync(legacy)?fs.readFileSync(legacy,'utf8').trim().split('\n').filter(Boolean).map(x=>({...JSON.parse(x),status:0,legacy:true})):[]
 write('state.json',{store:defaults,orders})
}
const business=require('./business.cjs')
let state=read('state.json')
business.init(state)
function commit(next){write('state.json',next);state=next}
let session='',until=0,attempts=[]
const check=(ok,msg='بيانات غير صالحة')=>{if(!ok)throw new Error(msg)}
const num=n=>Number.isSafeInteger(n)&&n>=0&&n<=10000000
const txt=(s,required=false)=>typeof s==='string'&&s.length<=3000&&(!required||s.trim())&&!/[<>]/.test(s)
const image=s=>typeof s==='string'&&(/^(?:[0-3]|hero)\.webp$|^logo\.svg$/.test(s)||(/^media\/[a-f0-9]{48}\.(png|jpg|webp)$/.test(s)&&fs.existsSync(path.join(root,s.slice(6)))))
function validate(s){
 const dual=a=>Array.isArray(a)&&a.length===2&&a.every(x=>txt(x))&&a.some(x=>x.trim())
 const members=a=>Array.isArray(a)&&a.every(i=>num(i)&&s.products[i])
 const link=u=>typeof u==='string'&&(/^(#[a-zA-Z0-9_-]*|mailto:[^<>\s]+|tel:[+0-9-]+)$/.test(u)||(/^https:\/\//.test(u)&&txt(u)&&URL.canParse(u)))
 check((s.groups||[]).every(g=>dual(g.title)&&members(g.ids)&&typeof g.active==='boolean'),'راجعي أسماء القوائم والمنتجات')
 check((s.links||[]).every(g=>dual(g.title)&&link(g.url)&&typeof g.active==='boolean'),'ضعي رابط https صحيحًا أو رابط قسم مثل #new')
 check((s.blocks||[]).every(g=>dual(g.title)&&members(g.ids)&&Array.isArray(g.copy)&&g.copy.length===2&&g.copy.every(x=>txt(x))&&(!g.image||image(g.image))&&typeof g.active==='boolean'),'راجعي الأقسام الإضافية')
 check((s.hiddenSections||[]).every(x=>['hero','racks','story','collectionStrip','reviews','help','newsletter'].includes(x)))
 check(Object.values(s.captions||{}).every(a=>Array.isArray(a)&&a.length===2&&a.every(x=>txt(x))))
 
 if(s.social!==undefined){
  const hosts=['youtube.com','facebook.com','x.com','instagram.com']
  check(Array.isArray(s.social)&&s.social.length===4&&s.social.every((url,i)=>{
   if(!url)return url===''
   try{
    const u=new URL(url)
    return txt(url)&&u.protocol==='https:'&&!u.username&&!u.password&&[hosts[i],'www.'+hosts[i]].includes(u.hostname)&&u.pathname.length>1
   }catch{return false}
  }),'أدخلي رابط حساب صحيح يبدأ بـ https لكل منصة')
 }
 if(s.reviews!==undefined){
  check(Array.isArray(s.reviews)&&s.reviews.every(r=>r&&txt(r.name,true)&&r.name.length<=48&&Number.isInteger(r.rating)&&r.rating>=1&&r.rating<=5&&Array.isArray(r.copy)&&r.copy.length===2&&r.copy.every(c=>txt(c)&&c.length<=350)&&r.copy.some(c=>c.trim())),'أدخلي اسمًا حتى ٤٨ حرفًا وتعليقًا حتى ٣٥٠ حرفًا وتقييمًا من ١ إلى ٥')
 }
 check(txt(s.brand,true)&&image(s.logo)&&txt(s.contact)&&num(s.shipping))
 check(['en','ar'].includes(s.language)&&typeof s.accept==='boolean'&&typeof s.story==='boolean')
 check(s.theme.length===7&&s.theme.every(c=>/^#[a-f0-9]{6}$/i.test(c)))
 check(s.labels.length===defaults.labels.length&&s.faq.length>=1&&s.slides.length>=1&&s.slides.length<=12&&s.pair.length===2)
 const strings=(x,n)=>Array.isArray(x)&&x.length===n&&x.every(v=>txt(v))
 check(strings(s.season,2)&&strings(s.policy,2)&&s.labels.every(x=>strings(x,2))&&s.faq.every(x=>strings(x,4)))
 const ref=n=>Number.isInteger(n)&&n>=-1&&n<s.products.length
 check(s.slides.every(x=>txt(x[0])&&txt(x[1])&&image(x[2])&&ref(x[3]))&&s.pair.every(ref))
 check(Array.isArray(s.products)&&s.products.length>=state.store.products.length)
 const codes=new Set()
 for(const [i,p] of s.products.entries()){
  if(p===null){
   check(!state.orders.some(o=>o.status!==4&&o.status!==3&&o.cart.some(c=>c.i===i)),'لا يمكن حذف منتج مرتبط بطلب مفتوح. اخفه مؤقتًا')
   continue
  }
  check(typeof p.active==='boolean'&&image(p.image)&&txt(p.sku,true)&&!codes.has(p.sku),'راجعي الصورة وكود المنتج الفريد')
  check((p.discount===undefined||(num(p.discount)&&p.discount<=100))&&(p.soldOut===undefined||typeof p.soldOut==='boolean'),'الخصم نسبة صحيحة من ٠ إلى ١٠٠')
  check(!p.gallery||(Array.isArray(p.gallery)&&p.gallery.every(image)))
  codes.add(p.sku)
  check(strings(p.piece,4)&&p.item.length===5&&[0,1,3,4].every(k=>txt(p.item[k],true))&&num(p.item[2]),'اسم المنتج والتصنيف مطلوبان باللغتين والسعر عدد صحيح')
  check(p.sizes.length&&new Set(p.sizes.map(x=>x.size)).size===p.sizes.length&&p.sizes.every(x=>txt(x.size,true)&&num(x.stock)),'راجعي المقاسات والكميات')
  check(!state.orders.some(o=>o.status<3&&o.cart.some(c=>c.i===i&&!p.sizes.some(v=>v.size===c.size))),'المقاس مرتبط بطلب مفتوح')
 }
}
const types={html:'text/html; charset=utf-8',css:'text/css',js:'text/javascript; charset=utf-8',svg:'image/svg+xml',webp:'image/webp',png:'image/png',jpg:'image/jpeg'}
require('node:http').createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('X-Frame-Options','DENY')
 function json(value,code=200){res.writeHead(code,{'Content-Type':'application/json'});res.end(JSON.stringify(value))}
 try{
 const url=req.url,host=req.headers.host
 if(!['localhost:'+port,'127.0.0.1:'+port].includes(host))return json({},403)
 const post=req.method==='POST'
 const admin=()=>session&&Date.now()<until&&req.headers.cookie?.split('; ').includes('ql='+session)
 let data
 if(post){
  if(req.headers.origin!=='http://'+host||req.headers['content-type']!=='application/json')return json({},403)
  let raw=''
  req.setEncoding('utf8')
  for await(const chunk of req){raw+=chunk;check(raw.length<7500000)}
  data=JSON.parse(raw)
 }else if(req.method!=='GET')return json({},405)
 if(url==='/api/subscribe'&&post){
  check(typeof data.email==='string')
  const email=data.email.trim().toLowerCase()
  check(email.length<=254&&/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email))
  if(!state.subscribers?.some(x=>x.email===email)){
   commit({...state,subscribers:[{email,date:Date.now()},...(state.subscribers||[])]})
  }
  return json({ok:true})
 }
 if(url==='/api/shop'&&!post){
  const sold=new Map()
  for(const order of state.orders){
   if(order.status!==3)continue
   for(const line of order.cart){
    if(state.store.products[line.i]?.active)
     sold.set(line.i,(sold.get(line.i)||0)+line.qty)
   }
  }
  const bestSellers=[...sold.keys()].sort((a,b)=>sold.get(b)-sold.get(a)||a-b)
  const products=state.store.products.map(p=>p&&({...p,salePrice:business.unit(p)/100}))
  return json({...state.store,products,bestSellers})
 }
 if(url==='/api/login'&&post){
  attempts=attempts.filter(x=>Date.now()-x<60000)
  if(attempts.length>=8)return json({error:'حاولي بعد دقيقة'},429)
  attempts.push(Date.now())
  const auth=read('auth.json')
  if(typeof data.pass!=='string'||data.pass.length>256||!crypto.timingSafeEqual(Buffer.from(password(data.pass,auth.salt).hash),Buffer.from(auth.hash)))return json({error:'كلمة المرور غير صحيحة'},401)
  attempts=[];session=token();until=Date.now()+8*3600000
  res.setHeader('Set-Cookie','ql='+session+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800')
  return json({ok:true})
 }
 if(url==='/orders'&&post){
  const {customer,phone,address,cart,version}=data,phone2=data.phone2||''
  check(txt(customer,true)&&txt(address,true)&&typeof phone==='string'&&/^01[0125]\d{8}$/.test(phone)&&typeof phone2==='string'&&(!phone2||/^01[0125]\d{8}$/.test(phone2))&&state.store.accept)
  if(version!==state.store.version)return json({error:'refresh'},409)
  const next=structuredClone(state),id=Math.max(Date.now(),(state.orders[0]?.id||0)+1),lines=business.reserve(next,cart,id),shipping=next.store.shipping
  next.orders.unshift({id,customer,phone,phone2,address,cart:lines,shipping,total:shipping+lines.reduce((a,x)=>a+Math.round(x.price*100)*x.qty,0)/100,status:0})
  next.store.version++;commit(next)
  return json({id,version:next.store.version})
 }
 if(url.startsWith('/api/')){
  if(!admin())return json({error:'سجلي الدخول'},401)
  if(url==='/api/admin'&&!post)return json(state)
  if(!post)return json({},405)
  if(url==='/api/logout'){session='';return json({ok:true})}
  if(url==='/api/password'){
   const auth=read('auth.json')
   check(password(data.old,auth.salt).hash===auth.hash&&typeof data.pass==='string'&&data.pass.length>=12&&data.pass.length<=256,'راجعي كلمة المرور الحالية والجديدة')
   write('auth.json',password(data.pass))
   if(fs.existsSync(initial))fs.unlinkSync(initial)
   session='';return json({ok:true})
  }
  if(url==='/api/upload'){
   const buf=Buffer.from(data.content,'base64')
   const ext=buf.subarray(0,8).toString('hex')==='89504e470d0a1a0a'?'png':buf.subarray(0,3).toString('hex')==='ffd8ff'?'jpg':buf.toString('ascii',0,4)==='RIFF'&&buf.toString('ascii',8,12)==='WEBP'?'webp':''
   check(ext&&buf.length<=5242880,'اختاري صورة PNG أو JPG أو WebP حتى ٥ ميجابايت')
   const name=token()+'.'+ext
   fs.writeFileSync(path.join(root,name),buf)
   return json({image:'media/'+name})
  }
  if(data.version!==state.store.version)return json({error:'تغيرت البيانات. أعيدي تحميل الصفحة قبل الحفظ'},409)
  const next=structuredClone(state)
  if(url==='/api/save'){validate(data);business.reconcile(next,data);next.store=data}
  else if(url==='/api/business')business.transact(next,data)
  else if(url==='/api/status'){
   const order=next.orders.find(x=>x.id===data.id)
   check(order&&num(data.status)&&data.status<=4&&order.status<3,'الطلب مغلق')
   business.finalize(next,order,data.status)
   order.status=data.status
  }else return json({},404)
  next.store.version++;commit(next);return json(state)
 }
 const file=url==='/'?'index.html':url==='/admin'?'admin.html':url.slice(1)
 if(!/^(index\.html|style\.css|store\.js|racks\.(js|css)|campaign-[12]\.webp|hanger-[0-3]\.webp|management\.js|merch\.js|admin\.(html|css|js))$/.test(file)&&!image(file))return json({},404)
 const buffer=fs.readFileSync(file.startsWith('media/')?path.join(root,file.slice(6)):path.join(__dirname,file))
 res.writeHead(200,{'Content-Type':types[file.split('.').pop()]});res.end(buffer)
 }catch(e){json({error:/^[\u0600-\u06ff]/.test(e.message)?e.message:'راجعي البيانات المدخلة'},400)}
}).listen(port,'127.0.0.1')
