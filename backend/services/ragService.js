/**
 * Grounded Agricultural RAG Knowledge Retrieval Service.
 */

const { pool } = require('../db');

const BANGLA_SUFFIXES = ['গুলো', 'গুলি', 'দের', 'য়ের', 'ের', 'তে', 'কে', 'য়', 'র', 'ে'];

function tokenize(text) {
  const cleaned = String(text || '')
    .toLowerCase()
    .replace(/[?!.,;:()'"“”‘’।\-_/\\]/g, ' ');
  const rawTokens = cleaned.split(/\s+/).filter((t) => t.length >= 2);
  const tokens = new Set();

  for (const tok of rawTokens) {
    tokens.add(tok);
    for (const suf of BANGLA_SUFFIXES) {
      if (tok.endsWith(suf) && tok.length - suf.length >= 2) {
        tokens.add(tok.slice(0, tok.length - suf.length));
      }
    }
  }
  return [...tokens];
}

/**
 * Searches verified agricultural knowledge documents using Bangla/English token scoring.
 * Strictly returns [] when no documents match so callers can trigger safe no-match fallback.
 */
async function searchAgriculturalKnowledge(queryText, limit = 3) {
  const tokens = tokenize(queryText);
  if (tokens.length === 0) return [];

  const [docs] = await pool.execute(
    'SELECT doc_id, title, source, category, keywords, content, updated_at FROM knowledge_documents'
  );
  if (!docs || docs.length === 0) return [];

  const scored = docs
    .map((doc) => {
      const title = String(doc.title || '').toLowerCase();
      const keywords = String(doc.keywords || '').toLowerCase();
      const category = String(doc.category || '').toLowerCase();
      const content = String(doc.content || '').toLowerCase();

      let score = 0;
      for (const tok of tokens) {
        if (title.includes(tok)) score += 5;
        if (keywords.includes(tok)) score += 4;
        if (category.includes(tok)) score += 2;
        if (content.includes(tok)) score += 2;
      }

      return { ...doc, relevance_score: score };
    })
    .filter((d) => d.relevance_score > 0)
    .sort((a, b) => b.relevance_score - a.relevance_score)
    .slice(0, limit);

  return scored;
}

module.exports = {
  searchAgriculturalKnowledge
};
