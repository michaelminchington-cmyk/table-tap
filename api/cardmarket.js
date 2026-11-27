let guidePromise;

async function getPriceGuide() {
  if (!guidePromise) {
    guidePromise = fetch("https://downloads.s3.cardmarket.com/productCatalog/priceGuide/price_guide_1.json", {
      headers: { "Accept": "application/json" }
    }).then(async response => {
      if (!response.ok) throw new Error("Cardmarket price guide request failed");
      return response.json();
    }).catch(error => {
      guidePromise = null;
      throw error;
    });
  }
  return guidePromise;
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const rawIds = typeof req.query.ids === "string" ? req.query.ids : "";
  const ids = [...new Set(rawIds.split(",").map(value => Number(value)).filter(id => Number.isSafeInteger(id) && id > 0))];
  if (!ids.length || ids.length > 100) {
    return res.status(400).json({ error: "Provide between 1 and 100 valid Cardmarket product IDs" });
  }

  try {
    const guide = await getPriceGuide();
    const wanted = new Set(ids);
    const prices = {};
    for (const entry of guide.priceGuides || []) {
      if (wanted.has(Number(entry.idProduct))) {
        prices[entry.idProduct] = {
          trend: entry.trend ?? null,
          avg: entry.avg ?? null,
          low: entry.low ?? null
        };
      }
    }

    res.setHeader("Cache-Control", "public, s-maxage=86400, stale-while-revalidate=3600");
    return res.status(200).json({
      createdAt: guide.createdAt || null,
      prices
    });
  } catch (error) {
    return res.status(502).json({ error: "Unable to retrieve Cardmarket's daily price guide" });
  }
}
