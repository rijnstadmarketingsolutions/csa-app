// Stripe-abonnementen: Checkout, klantportaal, webhook en automatisch inrichten (zonder SDK)
// Alleen STRIPE_SECRET_KEY is nodig: de deploy roept /api/billing/setup aan, die maakt de producten, prijzen en de webhook
// in Stripe aan en bewaart de prijs-id's en het webhookgeheim in de database (kv 'stripecfg').
import { json, err, enc, hex, safeEqual, sha256, kvPutStmt } from './lib.js';

const TIERS = ['plus', 'pro', 'elite', 'ultimate'];
const NAMES = { plus: 'Vantis Plus', pro: 'Vantis Pro', elite: 'Vantis Elite', ultimate: 'Vantis Ultimate' };
const AMOUNTS = { 'plus-month': 499, 'plus-year': 4900, 'pro-month': 1299, 'pro-year': 12900, 'elite-month': 2999, 'elite-year': 29900, 'ultimate-month': 5999, 'ultimate-year': 59900 };
const LABELS = { 'plus-month': '€ 4,99 per maand', 'plus-year': '€ 49 per jaar', 'pro-month': '€ 12,99 per maand', 'pro-year': '€ 129 per jaar', 'elite-month': '€ 29,99 per maand', 'elite-year': '€ 299 per jaar', 'ultimate-month': '€ 59,99 per maand', 'ultimate-year': '€ 599 per jaar' };
const EVENTS = ['checkout.session.completed', 'customer.subscription.created', 'customer.subscription.updated', 'customer.subscription.deleted'];

/* configuratie uit de database (door setup aangemaakt), per isolate een minuut onthouden */
let CFG = null, CFG_T = 0;
export async function loadStripeCfg(env) {
  if (!env.STRIPE_SECRET_KEY) { CFG = {}; return CFG; }
  if (CFG && Date.now() - CFG_T < 60e3) return CFG;
  try { const r = await env.DB.prepare("SELECT val FROM kv WHERE key='stripecfg'").first(); CFG = r ? JSON.parse(r.val) : {}; } catch { CFG = CFG || {}; }
  CFG_T = Date.now(); return CFG;
}
const cfg = () => CFG || {};
const PRICES = env => ({
  'plus-month': env.STRIPE_PRICE_PLUS || env.STRIPE_PRICE_ID || cfg().prices?.['plus-month'], 'plus-year': env.STRIPE_PRICE_PLUS_YEAR || env.STRIPE_PRICE_ID_YEAR || cfg().prices?.['plus-year'],
  'pro-month': env.STRIPE_PRICE_PRO || env.STRIPE_PRICE_ID_PRO || cfg().prices?.['pro-month'], 'pro-year': env.STRIPE_PRICE_PRO_YEAR || cfg().prices?.['pro-year'],
  'elite-month': env.STRIPE_PRICE_ELITE || cfg().prices?.['elite-month'], 'elite-year': env.STRIPE_PRICE_ELITE_YEAR || cfg().prices?.['elite-year'],
  'ultimate-month': env.STRIPE_PRICE_ULTIMATE || cfg().prices?.['ultimate-month'], 'ultimate-year': env.STRIPE_PRICE_ULTIMATE_YEAR || cfg().prices?.['ultimate-year'] });
const whsec = env => env.STRIPE_WEBHOOK_SECRET || cfg().whsec || null;
export const stripeReady = env => !!env.STRIPE_SECRET_KEY && !!whsec(env) && Object.values(PRICES(env)).some(Boolean);
export const stripeLive = env => /^sk_live_/.test(env.STRIPE_SECRET_KEY || '');
export function plans(env) {
  const P = PRICES(env); const L = [];
  for (const id of Object.keys(LABELS)) { const [tier, period] = id.split('-'); L.push({ id, tier, period, label: env['LABEL_' + id.replace('-', '_').toUpperCase()] || LABELS[id], available: !!P[id] }); }
  return { ready: stripeReady(env), test: stripeReady(env) && !stripeLive(env), trialDays: +(env.TRIAL_DAYS || 7), plans: L };
}
const PRICE = (env, id) => PRICES(env)[id];
const tierOf = t => TIERS.includes(t) ? t : 'plus';

async function stripe(env, path, params, method = 'POST') {
  const body = new URLSearchParams(); for (const [k, v] of Object.entries(params || {})) if (v != null) body.append(k, String(v));
  const url = 'https://api.stripe.com/v1' + path + (method === 'GET' && params ? '?' + body : '');
  const r = await fetch(url, { method, body: method === 'GET' || method === 'DELETE' ? undefined : body, headers: { authorization: 'Bearer ' + env.STRIPE_SECRET_KEY, 'content-type': 'application/x-www-form-urlencoded', 'stripe-version': '2024-06-20' } });
  const j = await r.json(); if (!r.ok) { const e = new Error(j.error?.message || 'Stripe-fout ' + r.status); e.status = r.status; throw e; } return j;
}

export async function checkout(env, user, origin, body = {}) {
  if (!stripeReady(env)) return err(503, 'Betalen is nog niet gekoppeld (Stripe-sleutels ontbreken).');
  const id = body.plan || 'plus-month'; const price = PRICE(env, id); if (!price) return err(400, 'Dit abonnement is niet beschikbaar.');
  const tier = tierOf(id.split('-')[0]);
  const u = await env.DB.prepare('SELECT trial_used,promo_until,promo_prev FROM users WHERE id=?').bind(user.user_id).first();
  const now = Date.now(); const days = +(env.TRIAL_DAYS || 7);
  // tijdens de gratis pre-signup-periode: de betaling start pas als die periode voorbij is (Stripe wil minstens 48 uur vooruit)
  const promoEnd = u?.promo_prev != null && u.promo_until > now + 49 * 36e5 ? Math.floor(u.promo_until / 1000) : null;
  const trial = !promoEnd && !u?.trial_used && days > 0;
  const s = await stripe(env, '/checkout/sessions', {
    mode: 'subscription', 'line_items[0][price]': price, 'line_items[0][quantity]': 1,
    success_url: origin + '/app#premium-ok', cancel_url: origin + '/app#premium',
    client_reference_id: user.user_id, ...(user.stripe_customer ? { customer: user.stripe_customer } : { customer_email: user.email }),
    'subscription_data[metadata][user_id]': user.user_id, 'subscription_data[metadata][tier]': tier, 'metadata[tier]': tier,
    ...(promoEnd ? { 'subscription_data[trial_end]': promoEnd } : trial ? { 'subscription_data[trial_period_days]': days } : {}),
    allow_promotion_codes: true, billing_address_collection: 'auto', locale: body.lang === 'nl' ? 'nl' : 'auto'
  });
  if (trial) await env.DB.prepare('UPDATE users SET trial_used=1 WHERE id=?').bind(user.user_id).run();
  return json({ url: s.url, trial: trial ? days : 0, startsAfterPromo: !!promoEnd });
}
export async function portal(env, user, origin) {
  if (!stripeReady(env)) return err(503, 'Betalen is nog niet gekoppeld.');
  if (!user.stripe_customer) return err(400, 'Nog geen abonnement.');
  const s = await stripe(env, '/billing_portal/sessions', { customer: user.stripe_customer, return_url: origin + '/app#premium' });
  return json({ url: s.url });
}

/* abonnement zetten; tijdens een gratis pre-signup-periode wordt het betaalde abonnement het abonnement ná die periode */
async function setPlan(env, where, val, plan, customer) {
  const col = where === 'id' ? 'id' : 'stripe_customer';
  const u = await env.DB.prepare(`SELECT id,promo_until,promo_prev FROM users WHERE ${col}=?`).bind(val).first(); if (!u) return;
  const inPromo = u.promo_prev != null && u.promo_until > Date.now();
  if (inPromo) await env.DB.prepare('UPDATE users SET promo_prev=?' + (customer ? ', stripe_customer=?' : '') + ' WHERE id=?').bind(...[plan, customer, u.id].filter(x => x !== undefined && x !== null)).run();
  else await env.DB.prepare('UPDATE users SET plan=?' + (customer ? ', stripe_customer=?' : '') + ' WHERE id=?').bind(...[plan, customer, u.id].filter(x => x !== undefined && x !== null)).run();
}

/** Controleert de Stripe-handtekening (t=…,v1=…) en verwerkt abonnementsgebeurtenissen. */
export async function webhook(env, request) {
  const secret = whsec(env); if (!secret) return err(503, 'Webhook niet ingesteld');
  const payload = await request.text(); const sig = request.headers.get('stripe-signature') || '';
  const parts = Object.fromEntries(sig.split(',').map(p => p.split('=')).filter(p => p.length === 2).map(([k, v]) => [k, v]));
  const v1s = sig.split(',').filter(p => p.startsWith('v1=')).map(p => p.slice(3));
  if (!parts.t || !v1s.length) return err(400, 'Geen handtekening');
  if (Math.abs(Date.now() / 1000 - Number(parts.t)) > 300) return err(400, 'Handtekening verlopen');
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const expected = hex(await crypto.subtle.sign('HMAC', key, enc.encode(parts.t + '.' + payload)));
  if (!v1s.some(v => safeEqual(v, expected))) return err(400, 'Ongeldige handtekening');
  const evt = JSON.parse(payload); const o = evt.data?.object || {};
  if (evt.type === 'checkout.session.completed' && o.client_reference_id) {
    await setPlan(env, 'id', o.client_reference_id, tierOf(o.metadata?.tier), o.customer);
  } else if (evt.type === 'customer.subscription.updated' || evt.type === 'customer.subscription.created') {
    const active = ['active', 'trialing', 'past_due'].includes(o.status);
    await setPlan(env, 'customer', o.customer, active ? tierOf(o.metadata?.tier) : 'free');
  } else if (evt.type === 'customer.subscription.deleted') {
    await setPlan(env, 'customer', o.customer, 'free');
  }
  return json({ received: true });
}

/** Eenmalig (en veilig om te herhalen): producten, prijzen en webhook in Stripe aanmaken.
 *  Beveiligd met x-setup-key = SHA-256 van STRIPE_SECRET_KEY (die heeft alleen de GitHub-workflow). */
export async function stripeSetup(request, env) {
  if (!env.STRIPE_SECRET_KEY) return err(503, 'STRIPE_SECRET_KEY ontbreekt.');
  const k = request.headers.get('x-setup-key') || ''; if (!safeEqual(k, await sha256(env.STRIPE_SECRET_KEY))) return err(403, 'Geen toegang.');
  const log = []; const prev = (await env.DB.prepare("SELECT val FROM kv WHERE key='stripecfg'").first()); const old = prev ? JSON.parse(prev.val) : {};
  const mode = stripeLive(env) ? 'live' : 'test';
  const out = { prices: {}, mode, whsec: old.mode === mode ? old.whsec : null, webhookId: old.mode === mode ? old.webhookId : null };
  // producten en prijzen (lookup_key maakt het herhaalbaar)
  const keys = Object.keys(AMOUNTS).map(id => 'vantis_' + id.replace('-', '_'));
  const found = await stripe(env, '/prices', { active: 'true', limit: 20, ...Object.fromEntries(keys.map((x, i) => ['lookup_keys[' + i + ']', x])) }, 'GET');
  const byKey = Object.fromEntries((found.data || []).map(p => [p.lookup_key, p]));
  for (const tier of TIERS) {
    let prod; try { prod = await stripe(env, '/products/vantis_' + tier, null, 'GET'); } catch (e) { if (e.status !== 404) throw e; }
    if (!prod) { prod = await stripe(env, '/products', { id: 'vantis_' + tier, name: NAMES[tier], 'metadata[tier]': tier, statement_descriptor: 'VANTIS ' + tier.toUpperCase().slice(0, 14) }); log.push('product ' + tier + ' aangemaakt'); }
    for (const period of ['month', 'year']) {
      const id = tier + '-' + period; const lk = 'vantis_' + tier + '_' + period; let pr = byKey[lk];
      if (pr && pr.unit_amount !== AMOUNTS[id]) pr = null; // prijs gewijzigd: nieuwe prijs, lookup_key verhuist mee
      if (!pr) { pr = await stripe(env, '/prices', { product: prod.id, currency: 'eur', unit_amount: AMOUNTS[id], 'recurring[interval]': period, lookup_key: lk, transfer_lookup_key: 'true', tax_behavior: 'inclusive', 'metadata[tier]': tier }); log.push('prijs ' + id + ' aangemaakt'); }
      out.prices[id] = pr.id;
    }
  }
  // webhook naar deze worker
  const url = (env.PUBLIC_URL || 'https://vantiscrypto.com') + '/api/billing/webhook';
  const hooks = await stripe(env, '/webhook_endpoints', { limit: 100 }, 'GET'); const mine = (hooks.data || []).filter(h => h.url === url);
  if (!out.whsec || !mine.some(h => h.id === out.webhookId)) {
    for (const h of mine) { await stripe(env, '/webhook_endpoints/' + h.id, null, 'DELETE'); log.push('oude webhook verwijderd'); }
    const h = await stripe(env, '/webhook_endpoints', { url, description: 'Vantis abonnementen', ...Object.fromEntries(EVENTS.map((e, i) => ['enabled_events[' + i + ']', e])) });
    out.whsec = h.secret; out.webhookId = h.id; log.push('webhook aangemaakt');
  }
  await kvPutStmt(env, 'stripecfg', out).run(); CFG = out; CFG_T = Date.now();
  return json({ ok: true, mode, prices: out.prices, webhook: out.webhookId, log });
}
