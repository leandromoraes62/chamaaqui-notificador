import admin from "firebase-admin";

// credenciais via env FIREBASE_SERVICE_ACCOUNT (JSON do service account)
if (!admin.apps?.length) {
  const svc = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (svc) {
    admin.initializeApp({
      credential: admin.credential.cert(JSON.parse(svc)),
    });
  } else {
    console.error("FIREBASE_SERVICE_ACCOUNT ausente");
  }
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  // proteção simples
  const apiKey = req.headers["x-api-key"];
  if (!apiKey || apiKey !== process.env.NOTIFY_API_KEY) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const { tokenFCM, titulo, mensagem, data } = req.body || {};
  if (!tokenFCM || !titulo || !mensagem) {
    return res.status(400).json({ error: "Campos obrigatórios: tokenFCM, titulo, mensagem" });
  }

  try {
    const msg = {
      token: tokenFCM,
      notification: { title: titulo, body: mensagem },
      data: data ? Object.fromEntries(Object.entries(data).map(([k, v]) => [String(k), String(v)])) : undefined,
      android: { priority: "high", notification: { channelId: "chamaaqui_padrao", sound: "default" } },
      apns: { payload: { aps: { sound: "default" } } }
    };
    const id = await admin.messaging().send(msg);
    return res.status(200).json({ ok: true, messageId: id });
  } catch (e) {
    console.error("Erro FCM:", e);
    return res.status(500).json({ error: "Falha ao enviar push" });
  }
}
