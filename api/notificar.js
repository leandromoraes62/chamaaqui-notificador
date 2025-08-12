const admin = require("firebase-admin");

if (!process.env.FIREBASE_SERVICE_ACCOUNT) {
  console.error("ERRO: Variável FIREBASE_SERVICE_ACCOUNT não encontrada.");
  process.exit(1);
}

const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
  });
}

const messaging = admin.messaging();

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Método não permitido" });
  }

  const apiKey = req.headers["x-api-key"];
  if (!apiKey || apiKey !== process.env.NOTIFY_API_KEY) {
    return res.status(401).json({ error: "Chave API inválida" });
  }

  const { token, title, body, data } = req.body;
  if (!token || !title || !body) {
    return res.status(400).json({ error: "Campos obrigatórios: token, title, body" });
  }

  try {
    await messaging.send({
      token,
      notification: { title, body },
      data: data || {}
    });
    return res.json({ success: true });
  } catch (error) {
    console.error("Erro ao enviar push:", error);
    return res.status(500).json({ error: error.message });
  }
};
