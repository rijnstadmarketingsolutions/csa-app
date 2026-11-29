// Livegang: tot LAUNCH_AT is Vantis "coming soon" (alleen staff in de app), daarna open.
// Pre-signups (aangemeld vóór de launch) krijgen bij hun eerste bezoek na de launch PROMO_DAYS dagen PROMO_TIER gratis, zonder betaalgegevens.
import { DAY, tierRank, kvPutStmt } from './lib.js';
import { isAdmin } from './admin.js';

export const launchAt = env => Date.parse(env.LAUNCH_AT || '2027-01-01T00:00:00+01:00');
export const prelaunch = (env, now = Date.now()) => now < launchAt(env);
export const promoDays = env => +(env.PROMO_DAYS || 10);
export const promoTier = env => env.PROMO_TIER || 'ultimate';
export const isStaff = (env, s) => !!s && (!!s.role || isAdmin(env, s));

/* betaalde functies worden pas afgeschermd na de launch, en alleen als Stripe echt gekoppeld is (anders kan niemand betalen) */
export const enforcedNow = (env, ready) => env.PREMIUM_ENFORCED === 'true' || (env.PREMIUM_ENFORCED !== 'never' && !prelaunch(env) && !!ready);

export function launchInfo(env) {
  return { at: launchAt(env), prelaunch: prelaunch(env), promoDays: promoDays(env), promoTier: promoTier(env) };
}

/** Na de launch: start de gratis periode voor een pre-signup die die nog niet had. Geeft de bijgewerkte sessie terug. */
export async function startPromo(env, s) {
  if (!s || prelaunch(env) || !s.presignup || s.promo_until) return s;
  const now = Date.now(); const until = now + promoDays(env) * DAY; const tier = promoTier(env);
  if (tierRank(s.plan) >= tierRank(tier)) { // heeft al minstens dit abonnement: alleen markeren dat de actie gebruikt is
    await env.DB.prepare('UPDATE users SET promo_until=? WHERE id=?').bind(now, s.user_id).run(); return { ...s, promo_until: now };
  }
  await env.DB.prepare('UPDATE users SET promo_prev=plan, plan=?, promo_until=?, trial_used=1 WHERE id=? AND promo_until IS NULL').bind(tier, until, s.user_id).run();
  return { ...s, promo_prev: s.plan, plan: tier, promo_until: until };
}

/** Cron: verlopen gratis periodes terugzetten naar het vorige (of inmiddels betaalde) abonnement. */
export async function endPromos(env) {
  const r = await env.DB.prepare('UPDATE users SET plan=COALESCE(promo_prev,\'free\'), promo_prev=NULL WHERE promo_prev IS NOT NULL AND promo_until IS NOT NULL AND promo_until<?').bind(Date.now()).run();
  return r.meta?.changes || 0;
}

/** Aantal pre-signups (voor de teller op de website), 10 minuten onthouden. */
export async function presignupCount(env) {
  const row = await env.DB.prepare("SELECT val,ts FROM kv WHERE key='psc'").first();
  if (row && Date.now() - row.ts < 10 * 60e3) return JSON.parse(row.val);
  const n = (await env.DB.prepare('SELECT COUNT(*) n FROM users WHERE presignup=1').first()).n;
  await kvPutStmt(env, 'psc', n).run(); return n;
}
