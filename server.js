// Noqta API - single serverless handler (Vercel Node runtime)
import crypto from 'node:crypto';
import admin from 'firebase-admin';

/* ---------- init ---------- */
function initAdmin() {
  if (admin.apps.length) return admin;
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) throw new Error('FIREBASE_SERVICE_ACCOUNT missing');
  const cred = JSON.parse(raw);
  if (cred.private_key) cred.private_key = cred.private_key.replace(/\\n/g, '\n');
  admin.initializeApp({ credential: admin.credential.cert(cred), projectId: cred.project_id });
  return admin;
}
const db = () => initAdmin().firestore();

/* ---------- config ---------- */
const DEFAULTS = {
  siteName: 'نُقطة',
  pointsPerUsd: 1000,
  usdPerDiamond: 0.012,
  minRedeemPoints: 1200,
  dailyInternalCap: 300,
  dailyOfferCap: 5000,
  maxTxUsd: 20,
  payoutNote: 'طلبات الاستبدال كتراجع فـ48 ساعة، والجواهر كتوصل فـ3 أيام عمل من بعد ما كتوصل أول دفعة من شركات المهام.',
  redeemOpen: false,
  packages: [
    { id: 'd100', diamonds: 100, points: 1200 },
    { id: 'd310', diamonds: 310, points: 3720 },
    { id: 'd520', diamonds: 520, points: 6240 },
    { id: 'd1060', diamonds: 1060, points: 12720 }
  ],
  offerwalls: {
    cpx: { enabled: false, appId: '', secret: '' },
    bitlabs: { enabled: false, appId: '', secret: '' },
    ayet: { enabled: false, appId: '', secret: '' },
    pollfish: { enabled: false, appId: '', secret: '' }
  }
};
const SEED_TASKS = [
  { id: 't_water', title: 'اقرا: علاش الما مهم', points: 50, minSeconds: 45, active: true,
    body: 'الجسم ديالك تقريباً 60% منو ما. الما كيساعد على الهضم، كيبقي حرارة الجسم معتدلة، وكينقي الكليتين. نقص الما كيسبب صداع وضعف فالتركيز. المختصين كينصحو بشرب من 1.5 حتى 2 لتر فالنهار، وزيادة فالصيف.',
    questions: [{ q: 'شحال من لتر كينصحو المختصين فالنهار؟', options: ['نص لتر', 'من 1.5 حتى 2 لتر', '5 لتر'], answer: 1 },
                { q: 'شنو كيسبب نقص الما؟', options: ['صداع وضعف التركيز', 'زيادة الطول', 'قوة العضلات'], answer: 0 }] },
  { id: 't_phone', title: 'اقرا: كيفاش تحافظ على بطارية التيليفون', points: 50, minSeconds: 45, active: true,
    body: 'البطارية كتقدم مع الوقت. باش تطول ليها: خليها بين 20% و85%، تجنب الحرارة العالية، حيّد الشارجيور ملي تكمل، واستعمل شارجيور أصلي. الشحن السريع بزاف كيسخن البطارية وكينقص من عمرها.',
    questions: [{ q: 'أشمن نسبة خير تحافظ بيها على البطارية؟', options: ['0% حتى 100%', 'بين 20% و85%', 'دائماً 100%'], answer: 1 },
                { q: 'شنو كيضر البطارية؟', options: ['الحرارة العالية', 'الطيران', 'الواي فاي'], answer: 0 }] },
  { id: 't_saving', title: 'اقرا: قاعدة 50/30/20 فالمصروف', points: 60, minSeconds: 50, active: true,
    body: 'قاعدة بسيطة لتقسيم الفلوس: 50% للحوايج الضرورية (ماكلة، كرا، نقل)، 30% للترفيه، و20% للتوفير. كتعاونك تشوف فين كتمشي الفلوس ديالك بلا ما تحرم راسك.',
    questions: [{ q: 'شحال كتخصص للتوفير فهاد القاعدة؟', options: ['20%', '50%', '30%'], answer: 0 },
                { q: '50% علاش كتخصص؟', options: ['للترفيه', 'للحوايج الضرورية', 'للتوفير'], answer: 1 }] },
  { id: 't_privacy', title: 'اقرا: كيفاش تحمي حسابك', points: 60, minSeconds: 50, active: true,
    body: 'ما تعطي كلمة السر لأي حد. استعمل كلمة سر مختلفة لكل حساب، فعل التحقق بخطوتين، وحذر من الروابط اللي كتطلب منك تسجل الدخول. إلا شكيتي فحساب، بدل كلمة السر دغيا.',
    questions: [{ q: 'شنو خاصك تدير إلا شكيتي فحسابك؟', options: ['تسنى', 'تبدل كلمة السر دغيا', 'تعطيها لصاحبك'], answer: 1 },
                { q: 'كلمة السر خاصها تكون…', options: ['نفسها فكل حساب', 'مختلفة لكل حساب', 'رقم قصير'], answer: 1 }] },
  { id: 't_focus', title: 'اقرا: طريقة 25 دقيقة للتركيز', points: 50, minSeconds: 45, active: true,
    body: 'تقنية بومودورو: خدم 25 دقيقة بلا أي تشتيت، من بعد خد راحة 5 دقايق. من بعد 4 دورات، خد راحة طويلة 20 دقيقة. كتخليك مركز وماشي مجهد.',
    questions: [{ q: 'شحال مدة الراحة القصيرة؟', options: ['5 دقايق', '20 دقيقة', 'ساعة'], answer: 0 },
                { q: 'من بعد شحال من دورة كتجي الراحة الطويلة؟', options: ['2', '4', '10'], answer: 1 }] },
  { id: 't_ff', title: 'اقرا: كيفاش تربح ماتش ففري فاير', points: 50, minSeconds: 45, active: true,
    body: 'نزل فمنطقة فيها موارد ولكن ماشي مزدحمة، اجمع السلاح والدرع بسرعة، تحرك مع الفريق وماتمشيش بوحدك، واستعمل الشجر والحجر كتغطية. آخر الدائرة، خليك فالحدود وخلق الخصوم يتلاقاو قبل منك.',
    questions: [{ q: 'أشمن منطقة خير للهبوط؟', options: ['المنطقة المزدحمة', 'منطقة فيها موارد وماشي مزدحمة', 'وسط الخريطة دائماً'], answer: 1 },
                { q: 'آخر الدائرة شنو خاصك تدير؟', options: ['تجري فالوسط', 'تبقى فالحدود وتسنى', 'تخرج من الدائرة'], answer: 1 }] }
];

async function getSettings() {
  const ref = db().collection('config').doc('main');
  const snap = await ref.get();
  if (!snap.exists) {
    await ref.set(DEFAULTS);
    const batch = db().batch();
    for (const t of SEED_TASKS) batch.set(db().collection('tasks').doc(t.id), t);
    await batch.commit();
    return DEFAULTS;
  }
  const s = snap.data();
  return { ...DEFAULTS, ...s, offerwalls: { ...DEFAULTS.offerwalls, ...(s.offerwalls || {}) } };
}
const publicSettings = (s) => ({
  siteName: s.siteName, pointsPerUsd: s.pointsPerUsd, usdPerDiamond: s.usdPerDiamond,
  minRedeemPoints: s.minRedeemPoints, dailyInternalCap: s.dailyInternalCap,
  dailyOfferCap: s.dailyOfferCap, payoutNote: s.payoutNote, redeemOpen: s.redeemOpen,
  packages: s.packages, offerwalls: Object.fromEntries(Object.entries(s.offerwalls).map(([k, v]) => [k, { enabled: !!v.enabled, appId: v.appId || '' }]))
});

/* ---------- helpers ---------- */
const hmac = (secret, msg) => crypto.createHmac('sha256', secret).update(msg).digest('hex');
const sha = (v) => crypto.createHash('sha256').update(String(v)).digest('hex');
const today = () => new Date().toISOString().slice(0, 10);
const json = (res, code, obj) => { res.statusCode = code; res.setHeader('content-type', 'application/json; charset=utf-8'); res.setHeader('cache-control', 'no-store'); res.end(JSON.stringify(obj)); };
const adminEmails = () => (process.env.ADMIN_EMAILS || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);

async function requireUser(req, res) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : '';
  if (!token) { json(res, 401, { error: 'no_token' }); return null; }
  let decoded;
  try { decoded = await initAdmin().auth().verifyIdToken(token); }
  catch (e) { json(res, 401, { error: 'bad_token' }); return null; }
  const ref = db().collection('users').doc(decoded.uid);
  let snap = await ref.get();
  if (!snap.exists) {
    const email = (decoded.email || '').toLowerCase();
    await ref.set({
      uid: decoded.uid, email, name: decoded.name || '', picture: decoded.picture || '',
      points: 0, lifetimePoints: 0, redeemedPoints: 0, status: 'active', flagged: false,
      createdAt: admin.firestore.FieldValue.serverTimestamp(), lastSeen: admin.firestore.FieldValue.serverTimestamp(),
      daily: { date: today(), internal: 0, offer: 0 }, fp: '', ipHash: '',
      refCode: sha(decoded.uid).slice(0, 8).toUpperCase(), referredBy: ''
    });
    snap = await ref.get();
  } else {
    await ref.update({ lastSeen: admin.firestore.FieldValue.serverTimestamp(), name: decoded.name || '', picture: decoded.picture || '' });
  }
  const data = snap.data();
  return { uid: decoded.uid, email: (decoded.email || '').toLowerCase(), doc: data, ref };
}

function rollDaily(user) {
  const d = today();
  const cur = user.daily || { date: d, internal: 0, offer: 0 };
  return cur.date === d ? cur : { date: d, internal: 0, offer: 0 };
}

/* ---------- internal task flow ---------- */
function startToken(uid, taskId, ts) {
  return hmac(process.env.SIGNING_SECRET || 'dev-secret', `${uid}|${taskId}|${ts}`);
}

/* ---------- postback handling ---------- */
const md5 = (v) => crypto.createHash('md5').update(String(v)).digest('hex');

async function creditOffer(res, s, network, txid, uid, amountUsd, status, raw) {
  if (!uid) return json(res, 400, { ok: false, error: 'missing_user' });
  const userRef = db().collection('users').doc(uid);
  const userSnap = await userRef.get();
  if (!userSnap.exists) return json(res, 404, { ok: false, error: 'unknown_user' });
  const rawStr = JSON.stringify(raw || {}).slice(0, 2000);

  // status 2 = the network reversed / charged back a completion
  if (String(status) === '2') {
    const revRef = db().collection('postbacks').doc(`${network}_${txid}_2`);
    if ((await revRef.get()).exists) return json(res, 200, { ok: true, duplicate: true });
    const creditSnap = await db().collection('postbacks').doc(`${network}_${txid}_1`).get();
    if (!creditSnap.exists) {
      await revRef.set({ network, txid, uid, status: 'reversed_unmatched', points: 0, raw: rawStr, createdAt: admin.firestore.FieldValue.serverTimestamp() });
      return json(res, 200, { ok: true, ignored: true });
    }
    const pts = Number(creditSnap.data().points || 0);
    await db().runTransaction(async (tx) => {
      const fresh = await tx.get(userRef);
      if (!fresh.exists) return;
      const u = fresh.data();
      tx.set(revRef, { network, txid, uid, status: 'reversed', points: pts, raw: rawStr, createdAt: admin.firestore.FieldValue.serverTimestamp() });
      tx.update(userRef, {
        points: Math.max(0, (u.points || 0) - pts),
        lifetimePoints: Math.max(0, (u.lifetimePoints || 0) - pts),
        reversedPoints: (u.reversedPoints || 0) + pts
      });
    });
    return json(res, 200, { ok: true, reversed: true, points: -pts });
  }

  if (!(amountUsd > 0)) return json(res, 400, { ok: false, error: 'missing_amount' });
  if (amountUsd > s.maxTxUsd) return json(res, 400, { ok: false, error: 'tx_too_big' });
  const txRef = db().collection('postbacks').doc(`${network}_${txid}_1`);
  if ((await txRef.get()).exists) return json(res, 200, { ok: true, duplicate: true });
  const u = userSnap.data();
  if (u.status !== 'active') return json(res, 403, { ok: false, error: 'suspended' });
  const daily = rollDaily(u);
  if (daily.offer + amountUsd * s.pointsPerUsd > s.dailyOfferCap) return json(res, 429, { ok: false, error: 'daily_cap' });
  const pts = Math.round(amountUsd * s.pointsPerUsd);
  await db().runTransaction(async (tx) => {
    const fresh = await tx.get(userRef);
    const fu = fresh.data();
    const d = rollDaily(fu);
    tx.set(txRef, { network, txid, uid, amountUsd, points: pts, status: 'credited', raw: rawStr, createdAt: admin.firestore.FieldValue.serverTimestamp() });
    tx.update(userRef, { points: (fu.points || 0) + pts, lifetimePoints: (fu.lifetimePoints || 0) + pts, daily: { ...d, offer: d.offer + pts } });
  });
  return json(res, 200, { ok: true, points: pts });
}

async function handlePostback(req, res, network, body, query) {
  const s = await getSettings();
  const cfg = s.offerwalls?.[network];
  if (!cfg || !cfg.enabled || !cfg.secret) return json(res, 503, { ok: false, error: 'network_not_configured' });
  const p = { ...(query || {}), ...(body || {}) };
  const txid = String(p.trans_id || p.txid || '');
  const uid = String(p.user_id || p.uid || '');

  // CPX Research native postback:
  // status=1 completed, status=2 reversed, hash = md5(trans_id + '-' + secure_hash)
  if (network === 'cpx' && p.hash && txid) {
    const got = String(p.hash).toLowerCase();
    const okHash = got === md5(`${txid}-${cfg.secret}`) || got === md5(`${txid}${cfg.secret}`);
    if (!okHash) return json(res, 401, { ok: false, error: 'bad_hash' });
    const usd = Number(p.amount_usd || p.amount_local || 0);
    return creditOffer(res, s, network, txid, uid, usd, String(p.status || '1'), p);
  }

  // generic signed postback (manual test / other networks):
  // sig = HMAC_SHA256(secret, "network|txid|uid|amount")
  const amount = Number(p.amount || p.payout || 0);
  const sig = String(p.sig || p.signature || '');
  if (!txid || !uid || !(amount > 0)) return json(res, 400, { ok: false, error: 'missing_params' });
  const expect = hmac(cfg.secret, `${network}|${txid}|${uid}|${amount}`);
  if (sig.length !== expect.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expect))) {
    return json(res, 401, { ok: false, error: 'bad_signature' });
  }
  return creditOffer(res, s, network, txid, uid, amount, '1', p);
}

/* ---------- router ---------- */
export default async function handler(req, res) {
  try {
    const url = new URL(req.url, `https://${req.headers.host || 'x'}`);
    const path = url.pathname.replace(/^\/api/, '').replace(/\/+$/, '') || '/';
    const method = req.method;
    let body = {};
    if (method === 'POST' || method === 'PUT') {
      body = await new Promise((resolve) => {
        let d = ''; req.on('data', c => { d += c; if (d.length > 1e6) req.destroy(); });
        req.on('end', () => { try { resolve(d ? JSON.parse(d) : {}); } catch { resolve({}); } });
      });
    }
    const q = Object.fromEntries(url.searchParams.entries());

    if (path === '/config' && method === 'GET') {
      const s = await getSettings();
      const web = process.env.FIREBASE_WEB_CONFIG ? JSON.parse(process.env.FIREBASE_WEB_CONFIG) : null;
      return json(res, 200, { web, settings: publicSettings(s) });
    }
    if (path.startsWith('/postback/')) return handlePostback(req, res, path.split('/')[2], body, q);

    const me = await requireUser(req, res);
    if (!me) return;
    const isAdmin = adminEmails().includes(me.email);
    const s = await getSettings();

    if (path.startsWith('/wall/') && method === 'GET') {
    const net = path.split('/')[2];
    const cfg = s.offerwalls?.[net];
    if (!cfg || !cfg.enabled || !cfg.appId || !cfg.secret) return json(res, 404, { error: 'network_not_configured' });
    if (me.doc.status !== 'active') return json(res, 403, { error: 'suspended' });
    if (net === 'cpx') {
      const u = new URL('https://offers.cpx-research.com/index.php');
      u.searchParams.set('app_id', String(cfg.appId));
      u.searchParams.set('ext_user_id', me.uid);
      u.searchParams.set('secure_hash', md5(`${me.uid}-${cfg.secret}`));
      if (me.doc.name) u.searchParams.set('username', String(me.doc.name).slice(0, 40));
      if (me.email) u.searchParams.set('email', me.email);
      u.searchParams.set('subid_1', 'noqta');
      return json(res, 200, { url: u.toString(), network: 'cpx' });
    }
    return json(res, 404, { error: 'unsupported_network' });
  }
  if (path === '/session' && method === 'POST') {
      const fp = String(body.fp || '').slice(0, 64);
      const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim();
      const ipHash = ip ? sha(ip).slice(0, 16) : '';
      const updates = { ipHash };
      if (fp && !me.doc.fp) {
        updates.fp = fp;
        const same = await db().collection('users').where('fp', '==', fp).limit(4).get();
        if (same.size >= 2) updates.flagged = true;
      }
      await me.ref.update(updates);
      return json(res, 200, { user: { ...me.doc, ...updates }, isAdmin, settings: publicSettings(s) });
    }
    if (path === '/me' && method === 'GET') {
      return json(res, 200, { user: me.doc, isAdmin, settings: publicSettings(s) });
    }
    if (path === '/tasks' && method === 'GET') {
      const done = await db().collection('completions').where('uid', '==', me.uid).get();
      const doneIds = new Set(done.docs.map(d => d.data().taskId));
      const snap = await db().collection('tasks').where('active', '==', true).get();
      const tasks = snap.docs.map(d => ({ id: d.id, title: d.data().title, points: d.data().points, minSeconds: d.data().minSeconds, done: doneIds.has(d.id) }));
      return json(res, 200, { tasks });
    }
    if (path === '/tasks/start' && method === 'POST') {
      const taskId = String(body.taskId || '');
      const tSnap = await db().collection('tasks').doc(taskId).get();
      if (!tSnap.exists) return json(res, 404, { error: 'no_task' });
      const t = tSnap.data();
      if ((await db().collection('completions').doc(`${me.uid}_${taskId}`).get()).exists) return json(res, 409, { error: 'already_done' });
      const ts = Date.now();
      return json(res, 200, { task: { id: taskId, title: t.title, body: t.body, minSeconds: t.minSeconds, points: t.points, questions: (t.questions || []).map(x => ({ q: x.q, options: x.options })) }, ts, token: startToken(me.uid, taskId, ts) });
    }
    if (path === '/tasks/complete' && method === 'POST') {
      const taskId = String(body.taskId || '');
      const ts = Number(body.ts || 0), token = String(body.token || '');
      const answers = Array.isArray(body.answers) ? body.answers : [];
      if (!token || token !== startToken(me.uid, taskId, ts)) return json(res, 400, { error: 'bad_token' });
      const tSnap = await db().collection('tasks').doc(taskId).get();
      if (!tSnap.exists) return json(res, 404, { error: 'no_task' });
      const t = tSnap.data();
      if (Date.now() - ts < (t.minSeconds || 0) * 1000) return json(res, 400, { error: 'too_fast' });
      const qs = t.questions || [];
      for (let i = 0; i < qs.length; i++) if (Number(answers[i]) !== qs[i].answer) return json(res, 200, { ok: false, error: 'wrong_answer', index: i });
      const cRef = db().collection('completions').doc(`${me.uid}_${taskId}`);
      if ((await cRef.get()).exists) return json(res, 409, { error: 'already_done' });
      const daily = rollDaily(me.doc);
      if (daily.internal + t.points > s.dailyInternalCap) return json(res, 429, { error: 'daily_cap' });
      let newPoints = 0;
      await db().runTransaction(async (tx) => {
        const uf = await tx.get(me.ref);
        const u = uf.data();
        const d = rollDaily(u);
        if (d.internal + t.points > s.dailyInternalCap) throw new Error('daily_cap');
        newPoints = (u.points || 0) + t.points;
        tx.set(cRef, { uid: me.uid, taskId, points: t.points, createdAt: admin.firestore.FieldValue.serverTimestamp() });
        tx.update(me.ref, { points: newPoints, lifetimePoints: (u.lifetimePoints || 0) + t.points, daily: { ...d, internal: d.internal + t.points } });
      });
      return json(res, 200, { ok: true, points: newPoints });
    }
    if (path === '/daily' && method === 'POST') {
      const d = rollDaily(me.doc);
      const last = me.doc.lastBonus || '';
      if (last === today()) return json(res, 429, { error: 'already_claimed' });
      const pts = 20;
      await me.ref.update({ points: admin.firestore.FieldValue.increment(pts), lifetimePoints: admin.firestore.FieldValue.increment(pts), lastBonus: today(), daily: d });
      return json(res, 200, { ok: true, points: (me.doc.points || 0) + pts, awarded: pts });
    }
    if (path === '/redeem' && method === 'POST') {
      const pkg = (s.packages || []).find(p => p.id === body.packageId);
      const ffUid = String(body.ffUid || '').trim(), ffNick = String(body.ffNick || '').trim();
      if (!pkg) return json(res, 400, { error: 'bad_package' });
      if (!/^\d{6,15}$/.test(ffUid)) return json(res, 400, { error: 'bad_ff_uid' });
      if (ffNick.length < 2) return json(res, 400, { error: 'bad_ff_nick' });
      if (!s.redeemOpen) return json(res, 403, { error: 'redeem_closed' });
      if ((me.doc.points || 0) < pkg.points) return json(res, 400, { error: 'not_enough_points' });
      if (me.doc.status !== 'active') return json(res, 403, { error: 'suspended' });
      const pending = await db().collection('redemptions').where('uid', '==', me.uid).where('status', '==', 'pending').get();
      if (pending.size >= 2) return json(res, 429, { error: 'too_many_pending' });
      const rRef = db().collection('redemptions').doc();
      await db().runTransaction(async (tx) => {
        const uf = await tx.get(me.ref);
        const u = uf.data();
        if ((u.points || 0) < pkg.points) throw new Error('not_enough_points');
        tx.set(rRef, { uid: me.uid, email: me.email, points: pkg.points, diamonds: pkg.diamonds, ffUid, ffNick, status: 'pending', note: '', createdAt: admin.firestore.FieldValue.serverTimestamp() });
        tx.update(me.ref, { points: (u.points || 0) - pkg.points, redeemedPoints: (u.redeemedPoints || 0) + pkg.points });
      });
      return json(res, 200, { ok: true, id: rRef.id });
    }
    if (path === '/history' && method === 'GET') {
      const [cs, rs] = await Promise.all([
        db().collection('completions').where('uid', '==', me.uid).limit(50).get(),
        db().collection('redemptions').where('uid', '==', me.uid).limit(50).get()
      ]);
      return json(res, 200, {
        completions: cs.docs.map(d => ({ id: d.id, taskId: d.data().taskId, points: d.data().points })),
        redemptions: rs.docs.map(d => ({ id: d.id, points: d.data().points, diamonds: d.data().diamonds, status: d.data().status, note: d.data().note || '' }))
      });
    }

    /* ---------- admin ---------- */
    if (path.startsWith('/admin')) {
      if (!isAdmin) return json(res, 403, { error: 'forbidden' });
      if (path === '/admin/overview' && method === 'GET') {
        const users = await db().collection('users').get();
        const reds = await db().collection('redemptions').where('status', '==', 'pending').get();
        const pbs = await db().collection('postbacks').limit(500).get();
        let pointsIssued = 0, usersCount = 0, flagged = 0;
        users.docs.forEach(d => { usersCount++; pointsIssued += d.data().lifetimePoints || 0; if (d.data().flagged) flagged++; });
        let usdIn = 0; pbs.docs.forEach(d => { usdIn += d.data().amountUsd || 0; });
        return json(res, 200, { usersCount, pointsIssued, flagged, pendingRedemptions: reds.size, usdIn: Math.round(usdIn * 100) / 100, settings: s });
      }
      if (path === '/admin/redemptions' && method === 'GET') {
        const st = q.status || 'pending';
        const snap = await db().collection('redemptions').where('status', '==', st).limit(100).get();
        return json(res, 200, { items: snap.docs.map(d => ({ id: d.id, ...d.data() })) });
      }
      if (path === '/admin/redemption' && method === 'POST') {
        const id = String(body.id || '');
        const action = String(body.action || '');
        const rRef = db().collection('redemptions').doc(id);
        const rSnap = await rRef.get();
        if (!rSnap.exists) return json(res, 404, { error: 'no_request' });
        const r = rSnap.data();
        if (r.status !== 'pending') return json(res, 409, { error: 'not_pending' });
        if (action === 'approve') { await rRef.update({ status: 'paid', note: String(body.note || ''), handledAt: admin.firestore.FieldValue.serverTimestamp() }); return json(res, 200, { ok: true }); }
        if (action === 'reject') {
          await db().runTransaction(async (tx) => {
            const rf = await tx.get(rRef);
            if (rf.data().status !== 'pending') throw new Error('not_pending');
            tx.update(rRef, { status: 'rejected', note: String(body.note || ''), handledAt: admin.firestore.FieldValue.serverTimestamp() });
            tx.update(db().collection('users').doc(r.uid), { points: admin.firestore.FieldValue.increment(r.points), redeemedPoints: admin.firestore.FieldValue.increment(-r.points) });
          });
          return json(res, 200, { ok: true });
        }
        return json(res, 400, { error: 'bad_action' });
      }
      if (path === '/admin/users' && method === 'GET') {
        const snap = await db().collection('users').limit(200).get();
        const list = snap.docs.map(d => { const x = d.data(); return { uid: x.uid, email: x.email, name: x.name, points: x.points, lifetimePoints: x.lifetimePoints, status: x.status, flagged: !!x.flagged }; });
        return json(res, 200, { users: list });
      }
      if (path === '/admin/user' && method === 'POST') {
        const uid = String(body.uid || '');
        const ref = db().collection('users').doc(uid);
        if (!(await ref.get()).exists) return json(res, 404, { error: 'no_user' });
        if (body.action === 'suspend') { await ref.update({ status: 'suspended' }); return json(res, 200, { ok: true }); }
        if (body.action === 'activate') { await ref.update({ status: 'active', flagged: false }); return json(res, 200, { ok: true }); }
        if (body.action === 'adjust') {
          const amount = Math.round(Number(body.amount || 0));
          await ref.update({ points: admin.firestore.FieldValue.increment(amount) });
          await db().collection('adjustments').add({ uid, amount, reason: String(body.reason || ''), by: me.email, createdAt: admin.firestore.FieldValue.serverTimestamp() });
          return json(res, 200, { ok: true });
        }
        return json(res, 400, { error: 'bad_action' });
      }
      if (path === '/admin/settings' && method === 'POST') {
        const patch = body.patch || {};
        const allowed = ['siteName', 'pointsPerUsd', 'usdPerDiamond', 'minRedeemPoints', 'dailyInternalCap', 'dailyOfferCap', 'maxTxUsd', 'payoutNote', 'redeemOpen', 'packages', 'offerwalls'];
        const clean = {};
        for (const k of allowed) if (k in patch) clean[k] = patch[k];
        await db().collection('config').doc('main').set(clean, { merge: true });
        return json(res, 200, { ok: true });
      }
      if (path === '/admin/tasks' && method === 'GET') {
        const snap = await db().collection('tasks').get();
        return json(res, 200, { tasks: snap.docs.map(d => ({ id: d.id, ...d.data() })) });
      }
      if (path === '/admin/task' && method === 'POST') {
        const id = String(body.id || '').trim() || `t_${Date.now()}`;
        const t = { title: String(body.title || ''), body: String(body.body || ''), points: Math.max(0, Math.round(Number(body.points || 0))), minSeconds: Math.max(10, Math.round(Number(body.minSeconds || 30))), active: body.active !== false, questions: Array.isArray(body.questions) ? body.questions : [] };
        await db().collection('tasks').doc(id).set(t, { merge: true });
        return json(res, 200, { ok: true, id });
      }
      return json(res, 404, { error: 'not_found' });
    }

    return json(res, 404, { error: 'not_found' });
  } catch (e) {
    console.error('ERR', e);
    return json(res, 500, { error: 'server_error', message: String(e && e.message || e) });
  }
}
