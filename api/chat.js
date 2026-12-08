// api/chat.js — Vercel serverless function (Node)
// المفتاح هنا على السيرفر بس: process.env.AI_API_KEY
// الفرونت عمره ما يشوف المفتاح ولا بيكلم الموديل مباشرة.

const SYSTEM_PROMPT = `انت مساعد دعم لمتجر "نور تك" للإلكترونيات.
قواعدك:
- رد بالعربي المصري، في سطرين أو تلاتة بالكتير.
- استخدم بيانات العميل اللي هتوصلك بس، ومتخترعش أي حاجة مش موجودة فيها.
- لو السؤال بره الطلبات والاشتراكات، قول إنك بتساعد في الدعم بس.
- متطلبش ومتذكرش أي بيانات حساسة (كارت، باسورد، رقم قومي).`;

// داتابيز وهمية للتجربة. في مشروعك دي بتبقى استعلام حقيقي (SELECT ... WHERE id = ?)
const DB = {
  u_1024: {
    name: "سارة",
    plan: "برو",
    renews_on: "2026-12-28",
    open_ticket: "تأخير شحن الطلب #4412",
    email: "sara@example.com",   // مش بنبعته للموديل
    card_last4: "4242"           // ولا ده
  }
};

// أسعار تقديرية لكل مليون توكن (دولار) — غيّرها لأسعار الموديل بتاعك
const PRICE_IN = 0.15;
const PRICE_OUT = 0.6;

// rate limit بسيط في الذاكرة لكل IP: 6 طلبات في الدقيقة
const hits = new Map();
function rateLimited(ip) {
  const now = Date.now();
  const WINDOW = 60000;
  const MAX = 6;
  const rec = hits.get(ip) || { start: now, n: 0 };
  if (now - rec.start > WINDOW) { rec.start = now; rec.n = 0; }
  rec.n += 1;
  hits.set(ip, rec);
  return { blocked: rec.n > MAX, retryAfter: Math.ceil((rec.start + WINDOW - now) / 1000) };
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "method_not_allowed" });
  }

  const ip = String(req.headers["x-forwarded-for"] || "local").split(",")[0].trim();
  const rl = rateLimited(ip);
  if (rl.blocked) {
    res.setHeader("Retry-After", String(rl.retryAfter));
    return res.status(429).json({ error: "too_many_requests", retry_after: rl.retryAfter });
  }

  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  body = body || {};
  const question = String(body.question || "").trim().slice(0, 400);
  if (!question) return res.status(400).json({ error: "empty_question" });

  // السياق من الداتابيز: الحقول المسموح بيها بس
  const row = DB.u_1024;
  const context = { name: row.name, plan: row.plan, renews_on: row.renews_on, open_ticket: row.open_ticket };

  const messages = [
    { role: "system", content: SYSTEM_PROMPT },
    { role: "user", content: "بيانات العميل: " + JSON.stringify(context) + "\nسؤال العميل: " + question }
  ];

  const key = process.env.AI_API_KEY;              // مفتاحك الحقيقي (اختياري هنا)
  const baseUrl = process.env.AI_BASE_URL || "https://text.pollinations.ai/openai";
  const model = process.env.AI_MODEL || "openai";
  const started = Date.now();

  try {
    const r = await fetch(baseUrl, {
      method: "POST",
      headers: Object.assign(
        { "Content-Type": "application/json" },
        key ? { Authorization: "Bearer " + key } : {}
      ),
      body: JSON.stringify({ model: model, messages: messages, max_tokens: 180, temperature: 0.4 }),
      signal: AbortSignal.timeout(15000)
    });
    if (!r.ok) throw new Error("model_http_" + r.status);

    const data = await r.json();
    const choice = data.choices && data.choices[0] && data.choices[0].message;
    const reply = String((choice && choice.content) || "").trim();
    if (!reply) throw new Error("empty_reply");

    const u = data.usage || {};
    const cost = ((u.prompt_tokens || 0) / 1e6) * PRICE_IN + ((u.completion_tokens || 0) / 1e6) * PRICE_OUT;

    return res.status(200).json({
      reply: reply,
      demo: !key,
      model: data.model || model,
      usage: { prompt_tokens: u.prompt_tokens || 0, completion_tokens: u.completion_tokens || 0 },
      cost_usd: Number(cost.toFixed(6)),
      ms: Date.now() - started,
      sent_context: context,
      note: key ? "بيستخدم مفتاح على السيرفر" : "مثال تجريبي بموديل عام مجاني من غير مفتاح"
    });
  } catch (err) {
    // fallback: رد من السياق المحفوظ بدل ما الواجهة تقع
    return res.status(200).json({
      reply: "أهلاً " + row.name + "! خطتك \"" + row.plan + "\" بتتجدد في " + row.renews_on +
             ". وعندك تذكرة مفتوحة: " + row.open_ticket + ". (الموديل مش متاح دلوقتي، ده رد مؤقت من السياق المحفوظ.)",
      demo: true,
      fallback: true,
      error: String(err.message || err),
      ms: Date.now() - started,
      usage: { prompt_tokens: 0, completion_tokens: 0 },
      cost_usd: 0,
      sent_context: context
    });
  }
};
