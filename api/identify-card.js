// Table Tap click-to-identify card vision endpoint.
// Uses Vercel AI Gateway OIDC in deployed Vercel functions; no browser API key.
export const config = {
  api: {
    bodyParser: { sizeLimit: "4mb" }
  }
};

function extractOutputText(response) {
  if (typeof response.output_text === "string" && response.output_text.trim()) {
    return response.output_text.trim();
  }
  return (response.output || [])
    .flatMap(item => Array.isArray(item.content) ? item.content : [])
    .filter(part => part.type === "output_text" && typeof part.text === "string")
    .map(part => part.text)
    .join("\n")
    .trim();
}

function parseCandidates(text) {
  const cleaned = String(text || "")
    .replace(/^﻿/, "")
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("Vision model returned no JSON candidate list");
  const parsed = JSON.parse(cleaned.slice(start, end + 1));
  if (!Array.isArray(parsed.candidates)) throw new Error("Vision response did not contain candidates");
  return parsed.candidates.slice(0, 2).map(candidate => {
    const name = String(candidate?.name || candidate?.title || "").trim().slice(0, 120);
    let confidence = Number(candidate?.confidence);
    if (Number.isFinite(confidence) && confidence > 0 && confidence <= 1) confidence *= 100;
    if (!Number.isFinite(confidence)) confidence = 0;
    return {
      name,
      confidence: Math.max(0, Math.min(100, Math.round(confidence))),
      visibleTitle: String(candidate?.visibleTitle || candidate?.visible_title || "").trim().slice(0, 120)
    };
  }).filter(candidate => candidate.name);
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  // Vercel Functions expose the runtime OIDC token on the incoming request,
  // not necessarily through process.env. Keep env fallbacks for local/dev use.
  const requestOidcToken = req.headers?.["x-vercel-oidc-token"];
  const token = process.env.AI_GATEWAY_API_KEY
    || process.env.VERCEL_OIDC_TOKEN
    || (Array.isArray(requestOidcToken) ? requestOidcToken[0] : requestOidcToken);
  if (!token) {
    return res.status(503).json({
      error: "AI Gateway authentication is unavailable in this deployment. Check Vercel OIDC or AI_GATEWAY_API_KEY."
    });
  }

  const image = req.body?.image;
  if (typeof image !== "string" || !/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(image)) {
    return res.status(400).json({ error: "A base64 JPEG, PNG or WebP card crop is required." });
  }
  if (image.length > 4_000_000) {
    return res.status(413).json({ error: "The isolated card image is too large. Please try again." });
  }

  const prompt = [
    "Identify the exact Magic: The Gathering card shown in this single isolated card photograph.",
    "This image is a perspective-corrected crop of ONE physical card, not a whole battlefield.",
    "The card may be upside down, rotated or mirrored. Mentally rotate or mirror it as needed.",
    "Prioritise reading the printed card title bar. Use the artwork, mana cost, type line and rules layout only as supporting evidence.",
    "Return no more than TWO distinct real Magic card names that are genuinely plausible from the visible title and card details.",
    "Do not guess from artwork alone. Do not invent card names. If the title is not legible enough to identify, return an empty candidates array.",
    "The confidence is your visual confidence from 0 to 100, not a guarantee. The first candidate must be your best reading.",
    'Return ONLY valid JSON in this exact shape: {"candidates":[{"name":"Exact official card name","confidence":92,"visibleTitle":"what you can read from the title bar"}]}'
  ].join(" ");

  try {
    const upstream = await fetch("https://ai-gateway.vercel.sh/v1/responses", {
      method: "POST",
      headers: {
        "Authorization": "Bearer " + token,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "inclusionai/ling-3.0-flash-vl",
        providerOptions: {
          gateway: { has: ["free"] }
        },
        store: false,
        max_output_tokens: 220,
        input: [{
          role: "user",
          content: [
            { type: "input_text", text: prompt },
            { type: "input_image", image_url: image, detail: "original" }
          ]
        }]
      }),
      signal: AbortSignal.timeout(30000)
    });

    const payload = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      const message = payload?.error?.message || payload?.message || "AI Gateway returned HTTP " + upstream.status;
      const status = upstream.status === 429 ? 429 : (upstream.status === 401 || upstream.status === 403 ? 503 : 502);
      return res.status(status).json({ error: String(message).slice(0, 400) });
    }

    const outputText = extractOutputText(payload);
    if (!outputText) return res.status(502).json({ error: "The vision model returned an empty response." });

    const candidates = parseCandidates(outputText);
    return res.status(200).json({
      candidates,
      model: "inclusionai/ling-3.0-flash-vl-free",
      usage: payload.usage || null
    });
  } catch (error) {
    const message = error?.name === "TimeoutError"
      ? "Card vision timed out. Please try again."
      : (error?.message || "Card vision request failed.");
    return res.status(502).json({ error: String(message).slice(0, 400) });
  }
}
