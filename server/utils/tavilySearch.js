// Tavily web search helper.
// Returns a plain-text snippet block suitable for passing to an LLM.
// Free tier: 1,000 credits/month, no credit card required.

const ENDPOINT = "https://api.tavily.com/search";

/**
 * Search for nutrition information for a food item.
 * Returns a string of concatenated snippets, or null on failure.
 */
async function searchFoodNutrition(foodName) {
  const key = process.env.TAVILY_API_KEY;
  if (!key) { console.log("[tavilySearch] TAVILY_API_KEY not set, skipping"); return null; }

  const query = `${foodName} nutrition facts calories protein carbs fat per 100g`;

  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        query,
        max_results: 3,
        search_depth: "basic",
        include_answer: true,
      }),
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error(`[tavilySearch] error ${res.status}:`, errText);
      return null;
    }

    const data = await res.json();

    // Combine the AI answer + top result snippets into one text block
    const parts = [];
    if (data.answer) parts.push(data.answer);
    if (Array.isArray(data.results)) {
      data.results.forEach(r => {
        if (r.content) parts.push(r.content);
      });
    }

    return parts.length ? parts.join("\n\n") : null;
  } catch {
    return null;
  }
}

module.exports = { searchFoodNutrition };
