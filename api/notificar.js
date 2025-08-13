// api/notificar.cjs  (CommonJS)
const admin = require('firebase-admin');
let firebaseReady = false;
function ensureFirebase() {
  if (firebaseReady) return;
  const { FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY } = process.env;
  if (!FIREBASE_PROJECT_ID || !FIREBASE_CLIENT_EMAIL || !FIREBASE_PRIVATE_KEY) return;
  if (!admin.apps.length) {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId: FIREBASE_PROJECT_ID,
        clientEmail: FIREBASE_CLIENT_EMAIL,
        privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
      }),
    });
  }
  firebaseReady = true;
}

async function sendViaServerKey(token, payload) {
  const key = process.env.FCM_SERVER_KEY;
  if (!key) throw new Error('FCM_SERVER_KEY ausente');
  const r = await fetch('https://fcm.googleapis.com/fcm/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `key=${key}` },
    body: JSON.stringify({ to: token, notification: { title: payload.title, body: payload.body }, data: payload.data || {} }),
  });
  if (!r.ok) throw new Error(`FCM erro ${r.status}: ${await r.text()}`);
  return r.json();
}

module.exports = async function handler(req, res) {
  try {
    if (req.method !== 'POST') return res.status(405).json({ error: 'Método não permitido' });

    const apiKey = req.headers['x-api-key'];
    if (!apiKey || apiKey !== process.env.NOTIFY_API_KEY) return res.status(401).json({ error: 'Chave inválida' });

    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const { token, title, body: msgBody, data } = body;
    if (!token) return res.status(400).json({ error: 'token obrigatório' });
    if (!title) return res.status(400).json({ error: 'title obrigatório' });
    if (!msgBody) return res.status(400).json({ error: 'body obrigatório' });

    ensureFirebase();

    if (firebaseReady) {
      const message = {
        token,
        notification: { title, body: msgBody },
        data: data ? Object.fromEntries(Object.entries(data).map(([k, v]) => [k, String(v)])) : {},
      };
      const id = await admin.messaging().send(message);
      return res.status(200).json({ ok: true, via: 'admin', id });
    } else {
      const result = await sendViaServerKey(token, { title, body: msgBody, data });
      return res.status(200).json({ ok: true, via: 'server-key', result });
    }
  } catch (err) {
    console.error('NOTIFICAR_ERRO:', err?.stack || err);
    return res.status(500).json({ error: 'Falha ao enviar push', detail: String(err?.message || err) });
  }
};
