module.exports = async function () {
  const base = process.env.MZ_AI_BASE;
  if (!base) throw new Error("MZ_AI_BASE is not set");
  const res = await fetch(base + "/ai-match.html");
  if (res.status !== 200) {
    throw new Error("ai-match.html returned " + res.status + " from " + base);
  }
  const text = await res.text();
  if (!text.includes("mz-ai/page.js") || !text.includes("TESTNET")) {
    throw new Error("ai-match.html is not the AI match page");
  }
};
