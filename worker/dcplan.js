// Ingeplande aankondigingen in #announcements (de contentplanning tot de launch).
// Elke cron-tik: wat nu aan de beurt is (tot 3 uur te laat) en nog niet gepost, wordt met de beelden van die dag gepost.
import { DC_PLAN } from './dcplan-data.js';
import { dcReady, dcEnv } from './discord.js';
import { kvPutStmt } from './lib.js';

const API = 'https://discord.com/api/v10';
async function announceChannel(env) {
  const gid = env.DISCORD_GUILD_ID; if (!gid) return null;
  const r = await fetch(`${API}/guilds/${gid}/channels`, { headers: { authorization: 'Bot ' + env.DISCORD_BOT_TOKEN } });
  if (!r.ok) return null; const list = await r.json();
  return (list.find(c => c.type === 0 && c.name === 'announcements') || list.find(c => c.type === 5 && c.name === 'announcements'))?.id || null;
}
export function duePlan(now = Date.now(), sent = {}) {
  return DC_PLAN.filter(x => !sent[x.id] && now >= Date.parse(x.at) && now < Date.parse(x.at) + 3 * 36e5);
}
async function post(env, ch, item) {
  const fd = new FormData();
  fd.append('payload_json', JSON.stringify({ content: item.text, allowed_mentions: { parse: item.everyone ? ['everyone'] : [] }, attachments: item.files.map((f, i) => ({ id: i, filename: f.split('/').pop() })) }));
  for (let i = 0; i < item.files.length; i++) {
    const a = await env.ASSETS.fetch(new Request('https://vantiscrypto.com' + item.files[i]));
    if (!a.ok) throw new Error('bestand ontbreekt: ' + item.files[i]);
    fd.append(`files[${i}]`, new Blob([await a.arrayBuffer()], { type: a.headers.get('content-type') || 'application/octet-stream' }), item.files[i].split('/').pop());
  }
  const r = await fetch(`${API}/channels/${ch}/messages`, { method: 'POST', headers: { authorization: 'Bot ' + env.DISCORD_BOT_TOKEN }, body: fd });
  return { ok: r.ok, status: r.status, err: r.ok ? null : (await r.text()).slice(0, 200) };
}
export async function dcPlanTick(env) {
  if (env.DCPLAN_OFF === 'true' || !dcReady(env)) return null;
  const row = await env.DB.prepare("SELECT val FROM kv WHERE key='dcplan'").first(); const sent = row ? JSON.parse(row.val) : {};
  const due = duePlan(Date.now(), sent); if (!due.length) return null;
  env = await dcEnv(env); const ch = await announceChannel(env); if (!ch) return { error: 'kanaal #announcements niet gevonden' };
  const out = {};
  for (const item of due) { const r = await post(env, ch, item).catch(e => ({ ok: false, err: e.message })); out[item.id] = r; if (r.ok) sent[item.id] = Date.now(); }
  await kvPutStmt(env, 'dcplan', sent).run(); return out;
}
/** Overzicht zonder te posten: welk kanaal, wat al gepost is en wat nog komt. */
export async function dcPlanStatus(env) {
  const row = await env.DB.prepare("SELECT val FROM kv WHERE key='dcplan'").first(); const sent = row ? JSON.parse(row.val) : {};
  const e = await dcEnv(env); const ch = dcReady(e) ? await announceChannel(e) : null;
  const files = {}; for (const x of DC_PLAN) for (const f of x.files) { const a = await env.ASSETS.fetch(new Request('https://vantiscrypto.com' + f, { method: 'HEAD' })); files[f] = a.ok; }
  return { ready: dcReady(e), off: env.DCPLAN_OFF === 'true', channel: ch, items: DC_PLAN.map(x => ({ id: x.id, at: x.at, files: x.files.length, sent: sent[x.id] || null })), filesOk: Object.values(files).every(Boolean), missing: Object.keys(files).filter(k => !files[k]) };
}
