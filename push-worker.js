const webpush = require('web-push');
const SB_URL = process.env.SB_URL;
const SB_KEY = process.env.SB_KEY;
const H = { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY };

async function getDoc() {
  const r = await fetch(SB_URL + '/rest/v1/sv_state?id=eq.main&select=doc', { headers: H, cache: 'no-store' });
  if (!r.ok) throw new Error('read ' + r.status);
  const a = await r.json();
  return a && a[0] ? a[0].doc : null;
}
async function putDoc(doc) {
  const r = await fetch(SB_URL + '/rest/v1/sv_state?id=eq.main', {
    method: 'PATCH',
    headers: Object.assign({}, H, { 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
    body: JSON.stringify({ doc: doc, updated_at: new Date().toISOString() })
  });
  if (!r.ok) throw new Error('write ' + r.status);
}

(async function () {
  const doc = await getDoc();
  if (!doc) { console.log('no doc'); return; }
  let changed = false;

  if (!doc.pushKeys || !doc.pushKeys.publicKey || !doc.pushKeys.privateKey) {
    const k = webpush.generateVAPIDKeys();
    doc.pushKeys = { publicKey: k.publicKey, privateKey: k.privateKey, at: Date.now() };
    changed = true;
    console.log('generated vapid keys');
  }
  webpush.setVapidDetails('mailto:hco.saramart@gmail.com', doc.pushKeys.publicKey, doc.pushKeys.privateKey);

  const subs = Array.isArray(doc.pushSubs) ? doc.pushSubs : [];
  const notifs = Array.isArray(doc.notifs) ? doc.notifs : [];
  const now = Date.now();

  notifs.forEach(function (n) {
    if (!n.sent && now - n.at >= 3600000) { n.sent = true; changed = true; }
  });
  const fresh = notifs.filter(function (n) { return !n.sent && now - n.at < 3600000; }).sort(function (a, b) { return a.at - b.at; });

  const byUser = {};
  fresh.forEach(function (n) { (byUser[n.to] = byUser[n.to] || []).push(n); });

  let sent = 0;
  for (const uid of Object.keys(byUser)) {
    const list = byUser[uid].slice(-3);
    const targets = subs.filter(function (s) { return s.user === uid; });
    if (!targets.length) {
      list.forEach(function (n) { n.sent = true; changed = true; });
      continue;
    }
    const body = list.length > 1 ? list.length + ' nouvelles notifications sur SV' : list[0].text;
    const payload = JSON.stringify({ title: 'SV', body: body, url: './' });
    for (const s of targets) {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, payload);
        sent++;
      } catch (e) {
        console.log('push error ' + (e && e.statusCode));
        if (e && (e.statusCode === 404 || e.statusCode === 410)) {
          doc.pushSubs = doc.pushSubs.filter(function (x) { return x.endpoint !== s.endpoint; });
          changed = true;
        }
      }
    }
    list.forEach(function (n) { n.sent = true; changed = true; });
  }

  if (changed) await putDoc(doc);
  console.log('done sent=' + sent + ' fresh=' + fresh.length + ' subs=' + subs.length);
})().catch(function (e) { console.error(e); process.exit(1); });
