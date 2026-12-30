import defaults from '../defaults.json' with { type: 'json' }
import business from '../business.cjs'

const MAX_BODY = 7_500_000
const MAX_IMAGE = 5 * 1024 * 1024
const CHUNK = 256 * 1024
const statuses = ['جديد', 'قيد التجهيز', 'تم الشحن', 'تم التسليم', 'ملغي', 'مرتجع']
const fail = (message, status = 400) => { throw Object.assign(new Error(message), { status }) }
const json = (value, status = 200, headers = {}) => new Response(JSON.stringify(value), {
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers }
})
const cashText = value => typeof value === 'string' && value.length <= 3000 && !/[<>]/.test(value)
const validImage = value => typeof value === 'string' && (/^(?:[0-3]|hero)\.webp$|^logo\.svg$/.test(value) || /^media\/[a-f0-9]{48}\.(png|jpg|webp)$/.test(value))

async function digest(value) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(value))))
}
const hex = bytes => Array.from(bytes, n => n.toString(16).padStart(2, '0')).join('')
async function equal(left, right) {
  const [a, b] = await Promise.all([digest(left), digest(right)])
  let difference = 0
  for (let i = 0; i < a.length; i++) difference |= a[i] ^ b[i]
  return difference === 0
}
async function passwordHash(password, salt, iterations = 120_000) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'])
  const saltBytes = Uint8Array.from(salt.match(/../g), pair => parseInt(pair, 16))
  const result = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: saltBytes, iterations, hash: 'SHA-256' }, key, 256)
  return hex(new Uint8Array(result))
}
async function verifyPassword(env, password) {
  if (typeof password !== 'string' || password.length > 128) return false
  const saved = await env.DB.prepare('SELECT salt,password_hash,iterations FROM queen_credentials WHERE id=1').first()
  return saved
    ? equal(await passwordHash(password, saved.salt, saved.iterations), saved.password_hash)
    : typeof env.ADMIN_PASSWORD === 'string' && equal(password, env.ADMIN_PASSWORD)
}

async function loadState(env) {
  let row = await env.DB.prepare('SELECT revision,data FROM queen_state WHERE id=1').first()
  if (!row) {
    const initial = { store: structuredClone(defaults), orders: [], subscribers: [] }
    business.init(initial)
    await env.DB.prepare('INSERT OR IGNORE INTO queen_state(id,revision,data) VALUES(1,0,?)').bind(JSON.stringify(initial)).run()
    row = await env.DB.prepare('SELECT revision,data FROM queen_state WHERE id=1').first()
  }
  const state = JSON.parse(row.data)
  business.init(state)
  return { revision: row.revision, state }
}
async function saveState(env, current, next, bumpStore = true) {
  if (bumpStore) next.store.version = current.state.store.version + 1
  const result = await env.DB.prepare('UPDATE queen_state SET revision=revision+1,data=? WHERE id=1 AND revision=?')
    .bind(JSON.stringify(next), current.revision).run()
  return result.meta.changes === 1
}

function validateStore(store, currentState) {
  const dual = value => Array.isArray(value) && value.length === 2 && value.every(cashText) && value.some(x => x.trim())
  const members = values => Array.isArray(values) && values.every(index => Number.isSafeInteger(index) && index >= 0 && store.products[index])
  const link = value => typeof value === 'string' && (/^(#[a-zA-Z0-9_-]*|mailto:[^<>\s]+|tel:[+0-9-]+)$/.test(value) || (/^https:\/\//.test(value) && cashText(value) && URL.canParse(value)))
  if (!Array.isArray(store.products) || store.products.length < currentState.store.products.length) fail('راجعي قائمة المنتجات')
  if ((store.groups || []).some(group => !dual(group.title) || !members(group.ids) || typeof group.active !== 'boolean')) fail('راجعي أسماء القوائم والمنتجات')
  if ((store.links || []).some(item => !dual(item.title) || !link(item.url) || typeof item.active !== 'boolean')) fail('راجعي الروابط')
  if ((store.blocks || []).some(item => !dual(item.title) || !members(item.ids) || !Array.isArray(item.copy) || item.copy.length !== 2 || item.copy.some(x => !cashText(x)) || (item.image && !validImage(item.image)) || typeof item.active !== 'boolean')) fail('راجعي الأقسام الإضافية')
  if ((store.hiddenSections || []).some(key => !['hero', 'racks', 'story', 'collectionStrip', 'reviews', 'help', 'newsletter'].includes(key))) fail('راجعي أقسام المتجر')
  if (Object.values(store.captions || {}).some(value => !Array.isArray(value) || value.length !== 2 || value.some(x => !cashText(x)))) fail('راجعي نصوص المتجر')
  if (store.social !== undefined) {
    const hosts = ['youtube.com', 'facebook.com', 'x.com', 'instagram.com']
    if (!Array.isArray(store.social) || store.social.length !== 4 || store.social.some((value, index) => {
      if (!value) return value !== ''
      try { const url = new URL(value); return !cashText(value) || url.protocol !== 'https:' || url.username || url.password || ![hosts[index], 'www.' + hosts[index]].includes(url.hostname) || url.pathname.length < 2 } catch { return true }
    })) fail('أدخلي روابط التواصل الصحيحة')
  }
  if (store.reviews !== undefined && (!Array.isArray(store.reviews) || store.reviews.some(review => !review || !cashText(review.name) || !review.name.trim() || review.name.length > 48 || !Number.isInteger(review.rating) || review.rating < 1 || review.rating > 5 || !Array.isArray(review.copy) || review.copy.length !== 2 || review.copy.some(text => !cashText(text) || text.length > 350) || !review.copy.some(text => text.trim())))) fail('راجعي الآراء والتقييمات')
  if (!cashText(store.brand) || !store.brand.trim() || !validImage(store.logo) || !cashText(store.contact) || !Number.isSafeInteger(store.shipping) || store.shipping < 0) fail('راجعي بيانات المتجر')
  if (!['en', 'ar'].includes(store.language) || typeof store.accept !== 'boolean' || typeof store.story !== 'boolean') fail('راجعي إعدادات المتجر')
  if (!Array.isArray(store.theme) || store.theme.length !== 7 || store.theme.some(color => !/^#[a-f0-9]{6}$/i.test(color))) fail('راجعي ألوان المتجر')
  const strings = (value, size) => Array.isArray(value) && value.length === size && value.every(cashText)
  if (!strings(store.season, 2) || !strings(store.policy, 2) || store.labels.length !== defaults.labels.length || store.labels.some(value => !strings(value, 2)) || !Array.isArray(store.faq) || !store.faq.length || store.faq.some(value => !strings(value, 4)) || !Array.isArray(store.slides) || !store.slides.length || store.slides.length > 12) fail('راجعي محتوى المتجر')
  const ref = value => Number.isInteger(value) && value >= -1 && value < store.products.length
  if (store.slides.some(slide => !cashText(slide[0]) || !cashText(slide[1]) || !validImage(slide[2]) || !ref(slide[3])) || !store.pair.every(ref)) fail('راجعي صور وأقسام الصفحة الرئيسية')
  const codes = new Set()
  for (const [index, product] of store.products.entries()) {
    if (product === null) {
      if (currentState.orders.some(order => order.status !== 4 && order.status !== 3 && order.cart.some(line => line.i === index))) fail('لا يمكن حذف منتج مرتبط بطلب مفتوح؛ أخفيه مؤقتًا')
      continue
    }
    if (typeof product.active !== 'boolean' || !validImage(product.image) || typeof product.sku !== 'string' || !product.sku.trim() || codes.has(product.sku) || !Array.isArray(product.piece) || product.piece.length !== 4 || product.piece.some(value => !cashText(value)) || !Array.isArray(product.item) || product.item.length !== 5 || [0, 1, 3, 4].some(key => !cashText(product.item[key]) || !product.item[key].trim()) || !Number.isSafeInteger(product.item[2]) || product.item[2] < 0) fail('راجعي بيانات المنتج وكوده وصورته')
    if ((product.discount !== undefined && (!Number.isSafeInteger(product.discount) || product.discount < 0 || product.discount > 100)) || (product.soldOut !== undefined && typeof product.soldOut !== 'boolean') || (product.gallery && (!Array.isArray(product.gallery) || product.gallery.some(image => !validImage(image))))) fail('راجعي خصم المنتج وصوره')
    codes.add(product.sku)
    if (!Array.isArray(product.sizes) || !product.sizes.length || new Set(product.sizes.map(size => size.size)).size !== product.sizes.length || product.sizes.some(size => !cashText(size.size) || !size.size.trim() || !Number.isSafeInteger(size.stock) || size.stock < 0)) fail('راجعي مقاسات المنتج والمخزون')
    if (currentState.orders.some(order => order.status < 3 && order.cart.some(line => line.i === index && !product.sizes.some(size => size.size === line.size)))) fail('المقاس مرتبط بطلب مفتوح')
  }
}

function cookieToken(request) {
  return (request.headers.get('cookie') || '').match(/(?:^|;\s*)ql=([^;]+)/)?.[1] || ''
}
async function sessionFor(env, request) {
  const token = cookieToken(request)
  if (!token) return null
  const tokenHash = hex(await digest(token))
  const session = await env.DB.prepare('SELECT token_hash FROM queen_sessions WHERE token_hash=? AND expires>?').bind(tokenHash, Date.now()).first()
  return session ? tokenHash : null
}
async function loginLimit(env, request) {
  const ip = request.headers.get('cf-connecting-ip') || 'unknown'
  const now = Date.now()
  const existing = await env.DB.prepare('SELECT window_start,hits FROM queen_login_attempts WHERE ip=?').bind(ip).first()
  if (existing && now - existing.window_start < 60_000 && existing.hits >= 8) fail('حاولي بعد دقيقة', 429)
  const windowStart = existing && now - existing.window_start < 60_000 ? existing.window_start : now
  const hits = windowStart === existing?.window_start ? existing.hits + 1 : 1
  await env.DB.prepare('INSERT INTO queen_login_attempts(ip,window_start,hits) VALUES(?,?,?) ON CONFLICT(ip) DO UPDATE SET window_start=excluded.window_start,hits=excluded.hits').bind(ip, windowStart, hits).run()
  return ip
}
function setCookie(token) {
  return `ql=${token}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=28800`
}

async function saveImage(env, request) {
  const body = await request.json()
  if (typeof body.content !== 'string' || body.content.length > Math.ceil(MAX_IMAGE * 4 / 3) + 8) fail('حجم الصورة أكبر من 5 ميجابايت')
  let binary
  try { binary = atob(body.content) } catch { fail('صيغة الصورة غير صحيحة') }
  if (!binary.length || binary.length > MAX_IMAGE) fail('حجم الصورة أكبر من 5 ميجابايت')
  const bytes = Uint8Array.from(binary, char => char.charCodeAt(0))
  const type = bytes[0] === 0x89 && new TextDecoder().decode(bytes.slice(1, 4)) === 'PNG' ? 'png'
    : bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff ? 'jpg'
      : new TextDecoder().decode(bytes.slice(0, 4)) === 'RIFF' && new TextDecoder().decode(bytes.slice(8, 12)) === 'WEBP' ? 'webp' : ''
  if (!type) fail('اختاري صورة PNG أو JPG أو WebP حتى 5 ميجابايت')
  const id = hex(crypto.getRandomValues(new Uint8Array(24))) + '.' + type
  const statements = [env.DB.prepare('INSERT INTO queen_media_files(id,mime_type,size) VALUES(?,?,?)').bind(id, type === 'jpg' ? 'image/jpeg' : `image/${type}`, bytes.length)]
  for (let offset = 0, part = 0; offset < bytes.length; offset += CHUNK, part++) {
    statements.push(env.DB.prepare('INSERT INTO queen_media_chunks(file_id,part,data) VALUES(?,?,?)').bind(id, part, bytes.slice(offset, offset + CHUNK).buffer))
  }
  await env.DB.batch(statements)
  return json({ image: `media/${id}` })
}
async function mediaResponse(env, pathname) {
  const id = pathname.slice('/media/'.length)
  if (!/^([a-f0-9]{48})\.(png|jpg|webp)$/.test(id)) fail('الملف غير موجود', 404)
  const file = await env.DB.prepare('SELECT mime_type,size FROM queen_media_files WHERE id=?').bind(id).first()
  if (!file) fail('الملف غير موجود', 404)
  const rows = await env.DB.prepare('SELECT data FROM queen_media_chunks WHERE file_id=? ORDER BY part').bind(id).all()
  const bytes = new Uint8Array(file.size)
  let offset = 0
  for (const row of rows.results) { const chunk = new Uint8Array(row.data); bytes.set(chunk, offset); offset += chunk.length }
  return new Response(bytes, { headers: { 'Content-Type': file.mime_type, 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' } })
}

async function handle(request, env) {
  const url = new URL(request.url)
  const path = url.pathname
  const method = request.method
  if (method !== 'GET' && method !== 'HEAD' && request.headers.get('origin') !== url.origin) fail('مصدر الطلب غير مسموح', 403)

  if (path.startsWith('/media/') && ['GET', 'HEAD'].includes(method)) return mediaResponse(env, path)
  if (path === '/api/shop' && method === 'GET') {
    const { state } = await loadState(env)
    const sold = new Map()
    for (const order of state.orders) if (order.status === 3) for (const line of order.cart) if (state.store.products[line.i]?.active) sold.set(line.i, (sold.get(line.i) || 0) + line.qty)
    return json({ ...state.store, products: state.store.products.map(product => product && ({ ...product, salePrice: business.unit(product) / 100 })), bestSellers: [...sold.keys()].sort((a, b) => sold.get(b) - sold.get(a) || a - b) })
  }
  if (path === '/api/subscribe' && method === 'POST') {
    const body = await request.json()
    if (typeof body.email !== 'string') fail('راجعي البريد الإلكتروني')
    const email = body.email.trim().toLowerCase()
    if (email.length > 254 || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)) fail('راجعي البريد الإلكتروني')
    const current = await loadState(env)
    const next = structuredClone(current.state)
    if (!next.subscribers?.some(item => item.email === email)) next.subscribers = [{ email, date: Date.now() }, ...(next.subscribers || [])]
    if (!await saveState(env, current, next, false)) fail('البيانات اتغيرت؛ حاولي مرة أخرى', 409)
    return json({ ok: true })
  }
  if (path === '/api/login' && method === 'POST') {
    const ip = await loginLimit(env, request)
    const body = await request.json()
    if (!await verifyPassword(env, body.pass)) fail('كلمة المرور غير صحيحة', 401)
    await env.DB.prepare('DELETE FROM queen_login_attempts WHERE ip=?').bind(ip).run()
    const token = hex(crypto.getRandomValues(new Uint8Array(24)))
    const tokenHash = hex(await digest(token))
    await env.DB.prepare('INSERT INTO queen_sessions(token_hash,expires) VALUES(?,?)').bind(tokenHash, Date.now() + 8 * 60 * 60 * 1000).run()
    return json({ ok: true }, 200, { 'Set-Cookie': setCookie(token) })
  }
  if (path === '/orders' && method === 'POST') {
    const body = await request.json()
    const phone2 = body.phone2 || ''
    if (!cashText(body.customer) || !body.customer.trim() || !cashText(body.address) || !body.address.trim() || typeof body.phone !== 'string' || !/^01[0125]\d{8}$/.test(body.phone) || typeof phone2 !== 'string' || (phone2 && !/^01[0125]\d{8}$/.test(phone2))) fail('راجعي بيانات الطلب')
    const current = await loadState(env)
    if (!current.state.store.accept) fail('الطلبات متوقفة حاليًا', 409)
    if (body.version !== current.state.store.version) fail('refresh', 409)
    const next = structuredClone(current.state)
    const id = Math.max(Date.now(), (current.state.orders[0]?.id || 0) + 1)
    const lines = business.reserve(next, body.cart, id)
    const shipping = next.store.shipping
    next.orders.unshift({ id, customer: body.customer.trim(), phone: body.phone, phone2, address: body.address.trim(), cart: lines, shipping, total: shipping + lines.reduce((sum, item) => sum + Math.round(item.price * 100) * item.qty, 0) / 100, status: 0 })
    if (!await saveState(env, current, next)) fail('البيانات اتغيرت؛ حدّثي الصفحة وجربي مرة أخرى', 409)
    return json({ id, version: next.store.version })
  }

  if (path.startsWith('/api/')) {
    const tokenHash = await sessionFor(env, request)
    if (path === '/api/logout' && method === 'POST') {
      if (tokenHash) await env.DB.prepare('DELETE FROM queen_sessions WHERE token_hash=?').bind(tokenHash).run()
      return json({ ok: true }, 200, { 'Set-Cookie': 'ql=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0' })
    }
    if (!tokenHash) fail('سجّلي الدخول', 401)
    if (path === '/api/admin' && method === 'GET') return json((await loadState(env)).state)
    if (path === '/api/upload' && method === 'POST') return saveImage(env, request)
    if (path === '/api/password' && method === 'POST') {
      const body = await request.json()
      if (!await verifyPassword(env, body.old) || typeof body.pass !== 'string' || body.pass.length < 12 || body.pass.length > 128) fail('راجعي كلمة المرور الحالية والجديدة (١٢ حرفًا على الأقل)')
      const salt = hex(crypto.getRandomValues(new Uint8Array(16)))
      const password = await passwordHash(body.pass, salt)
      await env.DB.batch([
        env.DB.prepare('INSERT INTO queen_credentials(id,salt,password_hash,iterations) VALUES(1,?,?,120000) ON CONFLICT(id) DO UPDATE SET salt=excluded.salt,password_hash=excluded.password_hash,iterations=excluded.iterations,changed_at=CURRENT_TIMESTAMP').bind(salt, password),
        env.DB.prepare('DELETE FROM queen_sessions')
      ])
      return json({ ok: true }, 200, { 'Set-Cookie': 'ql=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0' })
    }
    if (!['POST'].includes(method)) fail('الطريقة غير مسموحة', 405)
    const body = await request.json()
    const current = await loadState(env)
    if (body.version !== current.state.store.version) fail('تغيرت البيانات؛ حدّثي الصفحة قبل الحفظ', 409)
    const next = structuredClone(current.state)
    if (path === '/api/save') {
      validateStore(body, current.state)
      business.reconcile(next, body)
      next.store = body
    } else if (path === '/api/business') {
      business.transact(next, body)
    } else if (path === '/api/status') {
      const order = next.orders.find(item => item.id === body.id)
      if (!order || !Number.isSafeInteger(body.status) || body.status < 0 || body.status > 4 || order.status >= 3) fail('الطلب مغلق', 409)
      business.finalize(next, order, body.status)
      order.status = body.status
    } else return json({ error: 'مسار API غير موجود' }, 404)
    if (!await saveState(env, current, next)) fail('تغيرت البيانات؛ حدّثي الصفحة وجربي مرة أخرى', 409)
    return json(next)
  }

  if (['GET', 'HEAD'].includes(method)) return env.ASSETS.fetch(request)
  return json({ error: 'الطريقة غير مسموحة' }, 405)
}

export default {
  async fetch(request, env) {
    try {
      const length = Number(request.headers.get('content-length') || 0)
      if (length > MAX_BODY) fail('حجم الطلب أكبر من المسموح', 413)
      const response = await handle(request, env)
      const headers = new Headers(response.headers)
      headers.set('X-Content-Type-Options', 'nosniff')
      headers.set('Referrer-Policy', 'same-origin')
      headers.set('X-Frame-Options', 'DENY')
      headers.set('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'")
      return new Response(response.body, { status: response.status, statusText: response.statusText, headers })
    } catch (error) {
      if (!error.status) console.error('Queen L request failed', error.message)
      return json({ error: error.status ? error.message : 'تعذر حفظ البيانات. حاولي مرة أخرى.' }, error.status || 500, { 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY' })
    }
  },
  async scheduled(event, env) {
    await env.DB.batch([
      env.DB.prepare('DELETE FROM queen_sessions WHERE expires<?').bind(Date.now()),
      env.DB.prepare('DELETE FROM queen_login_attempts WHERE window_start<?').bind(Date.now() - 86_400_000)
    ])
  }
}
