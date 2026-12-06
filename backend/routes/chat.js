/**
 * agroWish Backend - Bangla AI Agricultural Assistant & Knowledge Grounding API
 * SRS Reference:
 * - Section 5: FR-18 (Bangla Chat Interface), FR-19 (Context-Aware Advice),
 *              FR-20 (Knowledge Base Retrieval), FR-27 (Data Isolation),
 *              FR-28 (Graceful Fallback), FR-29 (Source Attribution), FR-35 (No-Match Fallback)
 */

const express = require('express');
const router = express.Router();
const { pool } = require('../db');
const { authenticateToken } = require('../middleware/auth');
const { searchAgriculturalKnowledge } = require('../services/ragService');
const { CROP_DATABASE } = require('../services/recommendationEngine');
const { MIXED_CROPPING_DATABASE } = require('../services/mixedCroppingEngine');

router.use(authenticateToken);

// Common Bangla inflection suffixes to strip for fuzzy keyword stems
const BANGLA_SUFFIXES = ['গুলো', 'গুলি', 'দের', 'য়ের', 'ের', 'তে', 'কে', 'য়', 'র', 'ে'];

function tokenizeQuery(text) {
  const cleaned = String(text || '')
    .toLowerCase()
    .replace(/[?!.,;:()'"“”‘’।\-_/\\]/g, ' ');
  const rawTokens = cleaned.split(/\s+/).filter((t) => t.length >= 2);
  const tokenSet = new Set();

  for (const tok of rawTokens) {
    tokenSet.add(tok);
    for (const suf of BANGLA_SUFFIXES) {
      if (tok.endsWith(suf) && tok.length - suf.length >= 2) {
        tokenSet.add(tok.slice(0, tok.length - suf.length));
      }
    }
  }
  return [...tokenSet];
}

/**
 * Retrieves top relevant curated documents from `knowledge_documents` (FR-20)
 * Combines MySQL FULLTEXT relevance with Bangla/English token scoring.
 */
async function retrieveKnowledgeDocuments(queryText) {
  // Use advanced hybrid semantic retrieval with BARI/BRRI/DAE/FAO grounding
  try {
    const results = await searchAgriculturalKnowledge(queryText, 3);
    if (results && results.length > 0) return results;
  } catch (err) {
    console.warn('[RAG Search Notice]', err.message);
  }

  // Resilient DB fallback
  try {
    const [allDocs] = await pool.execute(
      'SELECT doc_id, title, source, category, keywords, content, updated_at FROM knowledge_documents'
    );
    if (allDocs.length === 0) return [];
    const tokens = tokenizeQuery(queryText);
    return allDocs
      .map((doc) => {
        let score = 0;
        for (const tok of tokens) {
          if ((doc.title || '').toLowerCase().includes(tok)) score += 5;
          if ((doc.content || '').toLowerCase().includes(tok)) score += 2;
        }
        return { ...doc, relevance_score: score };
      })
      .filter((d) => d.relevance_score > 0)
      .sort((a, b) => b.relevance_score - a.relevance_score)
      .slice(0, 3);
  } catch {
    return [];
  }
}

// TTL-based cache for endpoints that return 403/404 (never cache 400, expire after 10 minutes)
const ENDPOINT_UNAVAILABLE_TTL_MS = 10 * 60 * 1000;
const MODEL_DISCOVERY_TTL_MS = 60 * 60 * 1000;
const unavailableEndpoints = new Map();
let activeWorkingModel = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
let discoveredModelsCache = { expiresAt: 0, models: [] };

function isEndpointUnavailable(label) {
  const expiresAt = unavailableEndpoints.get(label);
  if (!expiresAt) return false;
  if (Date.now() >= expiresAt) {
    unavailableEndpoints.delete(label);
    return false;
  }
  return true;
}

function markEndpointUnavailable(label) {
  unavailableEndpoints.set(label, Date.now() + ENDPOINT_UNAVAILABLE_TTL_MS);
}

function scoreDiscoveredGeminiModel(modelName) {
  const lower = modelName.toLowerCase();
  let score = 0;
  if (lower.includes('flash-lite')) score += 300;
  else if (lower.includes('flash')) score += 200;
  else score += 100;

  const versionMatch = lower.match(/gemini-(\d+(?:\.\d+)?)/);
  if (versionMatch) {
    score += parseFloat(versionMatch[1]) * 10;
  }
  if (!lower.includes('preview') && !lower.includes('exp')) {
    score += 3;
  }
  return score;
}

/**
 * Dynamically discovers available generateContent Gemini models (cached for 1 hour)
 */
async function discoverGeminiModels(encodedKey, signal) {
  if (Date.now() < discoveredModelsCache.expiresAt && discoveredModelsCache.models.length > 0) {
    return discoveredModelsCache.models;
  }
  try {
    const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodedKey}`, {
      method: 'GET',
      signal
    });
    if (!resp.ok) return [];
    const json = await resp.json();
    const rawModels = Array.isArray(json?.models) ? json.models : [];
    const candidates = rawModels
      .filter((m) => {
        const methods = Array.isArray(m.supportedGenerationMethods) ? m.supportedGenerationMethods : [];
        const name = String(m.name || '').toLowerCase();
        if (!methods.includes('generateContent')) return false;
        if (!name.includes('gemini')) return false;
        if (/(embedding|aqa|tts|image|vision|robotics|computer-use|deep-research)/.test(name)) return false;
        return true;
      })
      .map((m) => String(m.name).replace(/^models\//, ''))
      .sort((a, b) => scoreDiscoveredGeminiModel(b) - scoreDiscoveredGeminiModel(a));

    discoveredModelsCache = {
      expiresAt: Date.now() + MODEL_DISCOVERY_TTL_MS,
      models: candidates
    };
    return candidates;
  } catch {
    return [];
  }
}

function isEligibleForLlm(text) {
  const s = String(text || '').trim();
  if (!s) return false;
  if (!/[\u0980-\u09FFa-zA-Z]/.test(s)) return false;
  if (/^unmatched_[a-z0-9_]+$/i.test(s)) return false;
  if (/^(?=.*\d)[a-z0-9]+(?:_[a-z0-9]+){2,}$/i.test(s)) return false;
  return true;
}

function normalizeBanglaGreeting(text) {
  return String(text || '')
    .replace(/^নমস্কার\s*[!।,]?\s*/u, 'আসসালামু আলাইকুম! ')
    .replace(/নমস্কার[!।]?/gu, 'আসসালামু আলাইকুম');
}

/**
 * Sanitizes multi-turn conversation history so roles strictly alternate user -> model -> user,
 * skipping leading model turns, consecutive same-role turns, and prior fallback error messages.
 */
function buildSanitizedGeminiContents(recentHistory, userPrompt) {
  const turns = [];
  if (Array.isArray(recentHistory) && recentHistory.length > 0) {
    for (const msg of recentHistory) {
      const rawText = String(msg?.message_text || '').trim();
      if (!rawText) continue;
      if (msg.is_fallback) continue;
      if (rawText.includes('তথ্য পাওয়া যায়নি') || rawText.includes('তথ্য পাওয়া যায়নি') || rawText.includes('তথ্য পাওয়া যায়নি')) {
        continue;
      }

      const role = msg.sender === 'USER' ? 'user' : 'model';
      const clipped = rawText.slice(0, 1200);

      if (turns.length === 0 && role === 'model') {
        continue;
      }

      const prev = turns[turns.length - 1];
      if (prev && prev.role === role) {
        prev.parts[0].text = `${prev.parts[0].text}\n${clipped}`;
      } else {
        turns.push({ role, parts: [{ text: clipped }] });
      }
    }
  }

  const last = turns[turns.length - 1];
  if (last && last.role === 'user') {
    last.parts[0].text = `${last.parts[0].text}\n${userPrompt}`;
  } else {
    turns.push({ role: 'user', parts: [{ text: userPrompt }] });
  }

  return turns;
}

function extractGeminiResponseText(json) {
  const parts = json?.candidates?.[0]?.content?.parts || [];
  const outputParts = parts.filter((p) => p && p.thought !== true);
  const selectedParts = outputParts.length > 0 ? outputParts : parts;
  return selectedParts.map((p) => p.text || '').join('').trim();
}

async function callGeminiEndpoint(label, url, systemPrompt, geminiContents, singleTurnContents, geminiKey, signal) {
  if (isEndpointUnavailable(label)) return { ok: false, nonAgri: false, text: null };

  for (let attempt = 0; attempt < 2; attempt++) {
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: geminiContents,
        generationConfig: { temperature: 0.35, maxOutputTokens: 2048 }
      })
    });

    if (resp.ok) {
      const json = await resp.json();
      const text = extractGeminiResponseText(json);
      if (text) {
        if (text.includes('NON_AGRI_QUERY')) {
          return { ok: true, nonAgri: true, text: null };
        }
        return { ok: true, nonAgri: false, text: normalizeBanglaGreeting(text) };
      }
      return { ok: false, nonAgri: false, text: null };
    }

    const errBody = await resp.text();
    console.error('[Gemini API Error]', label, resp.status, errBody.replace(geminiKey, '***'));

    // If multi-turn request returned HTTP 400, retry immediately as a single-turn request without blacklisting
    if (resp.status === 400 && geminiContents.length > 1) {
      const singleResp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: singleTurnContents,
          generationConfig: { temperature: 0.35, maxOutputTokens: 2048 }
        })
      });
      if (singleResp.ok) {
        const singleJson = await singleResp.json();
        const singleText = extractGeminiResponseText(singleJson);
        if (singleText) {
          if (singleText.includes('NON_AGRI_QUERY')) {
            return { ok: true, nonAgri: true, text: null };
          }
          return { ok: true, nonAgri: false, text: normalizeBanglaGreeting(singleText) };
        }
      } else {
        const singleErr = await singleResp.text();
        console.error('[Gemini Single-Turn Retry Error]', label, singleResp.status, singleErr.replace(geminiKey, '***'));
      }
      return { ok: false, nonAgri: false, text: null };
    }

    if (resp.status === 400) {
      return { ok: false, nonAgri: false, text: null };
    }

    if (resp.status === 403 || resp.status === 404) {
      markEndpointUnavailable(label);
      return { ok: false, nonAgri: false, text: null };
    }

    if (resp.status !== 503 && resp.status !== 429) {
      return { ok: false, nonAgri: false, text: null };
    }

    await new Promise((r) => setTimeout(r, 1200));
  }

  return { ok: false, nonAgri: false, text: null };
}

/**
 * Attempts grounded synthesis via configured Gemini AI (primary) or OpenAI (secondary)
 * Uses full farmer profile context + sanitized multi-turn chat history + verified knowledge docs.
 */
async function generateGroundedLlmResponse(question, matchedDocs = [], farmProfile = null, recentHistory = []) {
  const geminiKey = process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim();
  const openaiKey = process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY.trim();
  if (!geminiKey && !openaiKey) {
    console.warn('[Chat] GEMINI_API_KEY is not configured in backend/.env — using offline fallback.');
    return { text: null, nonAgri: false, model: null };
  }

  const hasDocs = Array.isArray(matchedDocs) && matchedDocs.length > 0;
  const contextBlock = hasDocs
    ? matchedDocs
        .map((d, i) => `[নথি ${i + 1}] শিরোনাম: ${d.title}\nউৎস: ${d.source}\nবিবরণ: ${d.content}`)
        .join('\n\n')
    : 'সরাসরি মিল থাকা কোনো নথি পাওয়া যায়নি।';

  const profileLine = farmProfile && farmProfile.district
    ? `কৃষকের খামার তথ্য: জেলা ${farmProfile.district}${farmProfile.upazila ? `, উপজেলা ${farmProfile.upazila}` : ''}, জমি ${farmProfile.land_size || 0} শতক, মাটি ${farmProfile.soil_type || 'দোআঁশ'}, পানির প্রাপ্যতা ${farmProfile.water_availability || 'মাঝারি'}, মৌসুম ${farmProfile.season || 'রবি'}, বাজেট ${farmProfile.budget || 0} টাকা${farmProfile.farming_goal ? `, লক্ষ্য: ${farmProfile.farming_goal}` : ''}।`
    : '';

  const systemPrompt =
    'আপনি "agroWish" কৃষি সহায়ক এআই (Google Gemini চালিত)। আপনি বাংলা, ইংরেজি এবং বাংলিশ (Banglish—যেমন "amr ekhn ki fosol kora uchit" বা "december month e ki ki cas kora jay") সব ধরনের প্রশ্ন নিখুঁতভাবে বুঝতে পারেন।\n' +
    '১. ভাষার নিয়ম: ব্যবহারকারী ইংরেজিতে প্রশ্ন করলে স্পষ্ট ও ভদ্র ইংরেজিতে (English) উত্তর দিন। ব্যবহারকারী বাংলা বা বাংলিশে (Banglish) প্রশ্ন করলে সহজ, স্পষ্ট, বাস্তবসম্মত ও বিনয়ী বাংলায় উত্তর দিন এবং বাংলায় সম্ভাষণ জানানোর সময় সর্বদা "আসসালামু আলাইকুম" ব্যবহার করুন (কখনোই "নমস্কার" ব্যবহার করবেন না)।\n' +
    '২. নিচে প্রদত্ত কৃষকের খামার তথ্য (যদি থাকে) এবং যাচাইকৃত কৃষি তথ্যভাণ্ডারের তথ্য প্রাসঙ্গিক হলে অগ্রাধিকার দিয়ে ব্যবহার করুন এবং উত্তরের শেষে প্রদত্ত উৎস উল্লেখ করুন।\n' +
    '৩. যদি প্রশ্নটি বাংলাদেশের কৃষি, কোন মৌসুমে/মাসে কী ফসল করা উচিত, বাগান, ফসল, সবজি, পোকামাকড়, রোগবালাই, মাটি, সার, সেচ, মাছ/পোল্ট্রি/গবাদিপশু পালন, কৃষি বাজার/লাভ-ক্ষতি, সাধারণ সম্ভাষণ কিংবা agroWish কীভাবে সাহায্য করতে পারে সে সংক্রান্ত হয়, তবে বাংলাদেশ কৃষি সম্প্রসারণ অধিদপ্তর (DAE), BARI ও BRRI-এর প্রচলিত বৈজ্ঞানিক ও সমন্বিত বালাই ব্যবস্থাপনা (IPM) অনুসারে বিস্তারিত, ব্যবহারযোগ্য ও নিরাপদ পরামর্শ দিন। রাসায়নিক বালাইনাশকের নির্দিষ্ট মাত্রার ক্ষেত্রে স্থানীয় উপজেলা কৃষি কর্মকর্তার পরামর্শ নিতে বলুন।\n' +
    '৪. শুধুমাত্র একদম অর্থহীন এলোমেলো অক্ষর বা কৃষি/খামার/সম্ভাষণের সাথে সম্পূর্ণ সম্পর্কহীন বিষয় (যেমন: রাজনীতি, সিনেমা, প্রোগ্রামিং, খেলাধুলা) হলে কেবলমাত্র NON_AGRI_QUERY লিখুন। কৃষি, ফসল বা সাধারণ সম্ভাষণ সংক্রান্ত কোনো প্রশ্নে কখনোই NON_AGRI_QUERY লিখবেন না।';

  const userPrompt = `${profileLine ? `${profileLine}\n\n` : ''}${hasDocs ? `যাচাইকৃত কৃষি তথ্যভাণ্ডার:\n${contextBlock}\n\n` : ''}কৃষকের প্রশ্ন: ${question}`;

  const geminiContents = buildSanitizedGeminiContents(recentHistory, userPrompt);
  const singleTurnContents = [{ role: 'user', parts: [{ text: userPrompt }] }];

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);

  try {
    if (geminiKey) {
      const encodedKey = encodeURIComponent(geminiKey);
      const glModels = [...new Set([
        process.env.GEMINI_MODEL,
        'gemini-3.5-flash-lite',
        'gemini-3.8-flash',
        'gemini-2.5-flash',
        'gemini-2.5-flash-lite'
      ].filter(Boolean))];

      // 1. Try priority Generative Language models first
      for (const model of glModels) {
        const label = `generativelanguage:${model}`;
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodedKey}`;
        const result = await callGeminiEndpoint(label, url, systemPrompt, geminiContents, singleTurnContents, geminiKey, controller.signal);
        if (result.ok) {
          if (result.nonAgri) return { text: null, nonAgri: true, model };
          activeWorkingModel = model;
          return { text: result.text, nonAgri: false, model };
        }
      }

      // 2. Auto-discover active generateContent models if all priority models failed
      const triedSet = new Set(glModels);
      const discovered = await discoverGeminiModels(encodedKey, controller.signal);
      for (const model of discovered.filter((m) => !triedSet.has(m)).slice(0, 3)) {
        const label = `generativelanguage:${model}`;
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodedKey}`;
        const result = await callGeminiEndpoint(label, url, systemPrompt, geminiContents, singleTurnContents, geminiKey, controller.signal);
        if (result.ok) {
          if (result.nonAgri) return { text: null, nonAgri: true, model };
          activeWorkingModel = model;
          return { text: result.text, nonAgri: false, model };
        }
      }

      // 3. Fallback to Vertex AI only after generativelanguage endpoints
      if (geminiKey.startsWith('AQ.')) {
        const vertexModel = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
        const label = `vertex:${vertexModel}`;
        const url = `https://aiplatform.googleapis.com/v1/publishers/google/models/${vertexModel}:generateContent?key=${encodedKey}`;
        const result = await callGeminiEndpoint(label, url, systemPrompt, geminiContents, singleTurnContents, geminiKey, controller.signal);
        if (result.ok) {
          if (result.nonAgri) return { text: null, nonAgri: true, model: vertexModel };
          return { text: result.text, nonAgri: false, model: vertexModel };
        }
      }
    }

    if (openaiKey) {
      const resp = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${openaiKey}`
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          temperature: 0.2,
          max_tokens: 600,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt }
          ]
        })
      });
      if (resp.ok) {
        const json = await resp.json();
        const text = json?.choices?.[0]?.message?.content;
        if (text && text.trim()) {
          if (text.includes('NON_AGRI_QUERY')) return { text: null, nonAgri: true, model: 'gpt-4o-mini' };
          return { text: normalizeBanglaGreeting(text.trim()), nonAgri: false, model: 'gpt-4o-mini' };
        }
      }
    }
  } catch (err) {
    console.warn('[Chat LLM Fallback Triggered]', err.message);
  } finally {
    clearTimeout(timer);
  }

  return { text: null, nonAgri: false, model: null };
}

/**
 * Smart local agricultural fallback used ONLY when external LLM APIs are unreachable or rate-limited.
 * Grounded in CROP_DATABASE and MIXED_CROPPING_DATABASE (DAE/BARI/BRRI standards).
 */
function buildLocalAgriculturalFallback(question, farmProfile = null) {
  const q = String(question || '').trim();
  if (!isEligibleForLlm(q)) return null;

  const lower = q.toLowerCase();
  const hasBanglaChars = /[\u0980-\u09FF]/.test(q);
  const banglishRegex = /\b(ki|kora|jay|korte|amr|amar|ekhn|ekhon|cas|chas|chash|fosol|foshole|dhan|alu|sobji|mas|maas|kivabe|kobe|kon|bhalo|valo|hobe|uchit|korbo|korte|pari)\b/i;
  const isBanglish = !hasBanglaChars && banglishRegex.test(lower);
  const replyInEnglish = !hasBanglaChars && !isBanglish;

  const agriPattern = /(\b(january|jan|february|feb|march|mar|april|apr|may|june|jun|july|jul|august|aug|september|sep|sept|october|oct|november|nov|december|dec|rabi|kharif|crop|crops|grow|growing|plant|planting|season|soil|fertilizer|irrigation|pest|disease|rice|paddy|wheat|potato|maize|corn|tomato|mustard|lentil|jute|mango|chili|onion|brinjal|okra|pumpkin|mungbean|fish|poultry|farm|farming|cultivation|cas|chas|chash|fosol|dhan|alu|sobji|sar|mati|sech|poka|rog|mach|pukur|murgi)\b|জানুয়ারি|ফেব্রুয়ারি|মার্চ|এপ্রিল|মে|জুন|জুলাই|আগস্ট|সেপ্টেম্বর|অক্টোবর|নভেম্বর|ডিসেম্বর|রবি|খরিপ|বৈশাখ|জ্যৈষ্ঠ|আষাঢ়|আষাঢ়|শ্রাবণ|ভাদ্র|আশ্বিন|কার্তিক|অগ্রহায়ণ|অগ্রহায়ণ|পৌষ|মাঘ|ফাল্গুন|চৈত্র|ফসল|চাষ|জমি|মাটি|ধান|আলু|ভুট্টা|সবজি|সার|সেচ|পোকা|রোগ|মাছ|পুকুর|মুরগি|কৃষি|আবাদ)/i;

  if (!agriPattern.test(q)) {
    return null;
  }

  let detectedSeason = null;
  let seasonNoteBn = '';
  let seasonNoteEn = '';

  if (/(\b(march|mar|april|apr|may|june|jun|kharif-1|kharif\s*1|summer)\b|মার্চ|এপ্রিল|মে|জুন|খরিপ-১|গ্রীষ্ম|বৈশাখ|জ্যৈষ্ঠ|চৈত্র)/i.test(lower)) {
    detectedSeason = 'খরিপ-১';
    seasonNoteBn = 'মার্চ-জুন সময়কাল বাংলাদেশের খরিপ-১ (গ্রীষ্ম/আউশ) মৌসুম';
    seasonNoteEn = 'March-June corresponds to Bangladesh Kharif-1 (Summer/Aus) season';
  } else if (/(\b(july|jul|august|aug|september|sep|sept|kharif-2|kharif\s*2|monsoon)\b|জুলাই|আগস্ট|সেপ্টেম্বর|খরিপ-২|বর্ষা|আষাঢ়|আষাঢ়|শ্রাবণ|ভাদ্র|আশ্বিন)/i.test(lower)) {
    detectedSeason = 'খরিপ-২';
    seasonNoteBn = 'জুলাই-অক্টোবর সময়কাল বাংলাদেশের খরিপ-২ (বর্ষা/আমন) মৌসুম';
    seasonNoteEn = 'July-October corresponds to Bangladesh Kharif-2 (Monsoon/Aman) season';
  } else if (/(\b(october|oct|november|nov|december|dec|january|jan|february|feb|rabi|winter)\b|অক্টোবর|নভেম্বর|ডিসেম্বর|জানুয়ারি|ফেব্রুয়ারি|রবি|শীত|কার্তিক|অগ্রহায়ণ|অগ্রহায়ণ|পৌষ|মাঘ|ফাল্গুন)/i.test(lower)) {
    detectedSeason = 'রবি';
    seasonNoteBn = 'অক্টোবর-ফেব্রুয়ারি (এবং রবি প্রলম্বিত মার্চ পর্যন্ত) বাংলাদেশের রবি (শীতকালীন) মৌসুম';
    seasonNoteEn = 'October-February represents Bangladesh Rabi (Winter) season';
  } else if (farmProfile?.season) {
    detectedSeason = farmProfile.season;
    seasonNoteBn = `আপনার খামার প্রোফাইলের ${farmProfile.season} মৌসুম অনুযায়ী`;
    seasonNoteEn = `Based on your farm profile season (${farmProfile.season})`;
  }

  const seasonCrops = detectedSeason
    ? CROP_DATABASE.filter((c) => Array.isArray(c.seasons) && c.seasons.includes(detectedSeason))
    : CROP_DATABASE.slice(0, 6);

  const seasonMixed = detectedSeason
    ? MIXED_CROPPING_DATABASE.filter((m) => Array.isArray(m.seasons) && m.seasons.includes(detectedSeason)).slice(0, 3)
    : MIXED_CROPPING_DATABASE.slice(0, 3);

  const seasonalHighlightsBn = {
    'খরিপ-১': 'আউশ ধান (ব্রি ধান৪৮/৯৮), পাট (ও-৯৮৯৭/রবি-১), ভুট্টা, মুগডাল (বারি মুগ-৬), তিল এবং গ্রীষ্মকালীন সবজি (করলা, ঢেঁড়স, বরবটি, চিচিঙ্গা, চালকুমড়া, কচু)।',
    'খরিপ-২': 'আমন ধান (ব্রি ধান৪৯/৭৫/৮৭), বর্ষাকালীন সবজি (শিম, লাউ, পুঁইশাক, মুখীকচু) এবং আইলে সবজি চাষ।',
    'রবি': 'বোরো ধান (ব্রি ধান৮৯/বঙ্গবন্ধু ধান১০০), গম (বারি গম-৩৩), আলু, ভুট্টা, সরিষা (বারি সরিষা-১৪), মসুর ডাল, টমেটো, পেঁয়াজ ও শীতকালীন সবজি।'
  };

  const seasonalHighlightsEn = {
    'খরিপ-১': 'Aus rice (BRRI dhan48/98), Jute (O-9897), Maize, Mungbean (BARI Mung-6), Sesame, and summer vegetables (Bitter Gourd, Okra, Yardlong Bean, Taro).',
    'খরিপ-২': 'Aman rice (BRRI dhan49/75/87), Monsoon vegetables (Country Bean, Bottle Gourd, Malabar Spinach, Taro) and bund cropping.',
    'রবি': 'Boro rice (BRRI dhan89/Bangabandhu dhan100), Wheat (BARI Gom-33), Potato, Maize, Mustard, Lentil, Tomato, Onion, and winter vegetables.'
  };

  if (replyInEnglish) {
    const cropBullets = seasonCrops.slice(0, 5).map((c) => {
      const vars = (c.varieties || []).slice(0, 2).map((v) => v.name).join(', ');
      return `- ${c.name} (${c.name_bn})${vars ? ` — Varieties: ${vars}` : ''} | Soils: ${(c.suitable_soils || []).join(', ')}`;
    }).join('\n');

    const mixedBullets = seasonMixed.map((m) => (
      `- ${m.name_en} (LER ${m.ler}, +${m.land_advantage_percentage}% land productivity)`
    )).join('\n');

    return (
      `${seasonNoteEn ? `${seasonNoteEn}.\n\n` : ''}` +
      `${detectedSeason && seasonalHighlightsEn[detectedSeason] ? `Recommended seasonal crops: ${seasonalHighlightsEn[detectedSeason]}\n\n` : ''}` +
      `Suitable Crops (DAE / BARI / BRRI):\n${cropBullets}\n\n` +
      `${mixedBullets ? `Profitable Mixed Cropping Options:\n${mixedBullets}\n\n` : ''}` +
      `Tip: Ensure proper drainage/irrigation based on your soil type and consult your local Upazila Agriculture Office (DAE) for location-specific seed and fertilizer doses.\n\nSource: DAE / BARI / BRRI (agroWish Knowledge Base)`
    );
  }

  const cropBulletsBn = seasonCrops.slice(0, 5).map((c) => {
    const vars = (c.varieties || []).slice(0, 2).map((v) => v.name_bn || v.name).join(', ');
    return `- ${c.name_bn}${vars ? ` (জাত: ${vars})` : ''} — উপযোগী মাটি: ${(c.suitable_soils || []).join(', ')}`;
  }).join('\n');

  const mixedBulletsBn = seasonMixed.map((m) => (
    `- ${m.name_bn} (LER ${m.ler}, +${m.land_advantage_percentage}% বাড়তি উৎপাদনশীলতা)`
  )).join('\n');

  return (
    `আসসালামু আলাইকুম! ${seasonNoteBn ? `${seasonNoteBn}।` : 'বাংলাদেশের কৃষি মৌসুম অনুযায়ী আপনার জন্য উপযোগী ফসল ও পরামর্শ নিচে দেওয়া হলো:'}\n\n` +
    `${detectedSeason && seasonalHighlightsBn[detectedSeason] ? `প্রধান সুপারিশকৃত ফসল: ${seasonalHighlightsBn[detectedSeason]}\n\n` : ''}` +
    `উপযোগী ফসল ও জাত (DAE / BARI / BRRI):\n${cropBulletsBn}\n\n` +
    `${mixedBulletsBn ? `লাভজনক মিশ্র চাষ মডেল:\n${mixedBulletsBn}\n\n` : ''}` +
    `পরামর্শ: মাটির ধরন ও সেচ সুবিধা অনুযায়ী বীজ বপন করুন এবং জমিতে পানি নিষ্কাশন ব্যবস্থা ঠিক রাখুন। সার ও বালাইনাশকের সুনির্দিষ্ট মাত্রার জন্য স্থানীয় উপজেলা কৃষি অফিস (DAE)-এর সাথে পরামর্শ করুন।\n\nউৎস: DAE / BARI / BRRI (agroWish কৃষি তথ্যভাণ্ডার)`
  );
}

/**
 * GET /api/chat/status
 * Reports whether Gemini AI is configured and active for the chat assistant
 */
router.get('/status', (req, res) => {
  const geminiConfigured = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim());
  return res.status(200).json({
    success: true,
    gemini_configured: geminiConfigured,
    model: activeWorkingModel || process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite'
  });
});

/**
 * GET /api/chat/sessions
 * FR-18, FR-27: List authenticated farmer's chat sessions
 */
router.get('/sessions', async (req, res) => {
  try {
    const userId = req.user.id || req.user.user_id;
    const [sessions] = await pool.execute(
      `SELECT s.session_id, s.title, s.started_at,
              COUNT(m.message_id) AS message_count,
              MAX(m.sent_at) AS last_message_at
       FROM chat_sessions s
       LEFT JOIN chat_messages m ON s.session_id = m.session_id
       WHERE s.user_id = ?
       GROUP BY s.session_id, s.title, s.started_at
       ORDER BY COALESCE(MAX(m.sent_at), s.started_at) DESC
       LIMIT 30`,
      [userId]
    );

    return res.status(200).json({
      success: true,
      sessions
    });
  } catch (error) {
    console.error('[GET /api/chat/sessions Error]', error);
    return res.status(500).json({ success: false, message: 'চ্যাট সেশন লোড করতে সমস্যা হয়েছে।' });
  }
});

/**
 * GET /api/chat/sessions/:sessionId/messages
 * FR-18, FR-27: Load message history for a specific session owned by the user
 */
router.get('/sessions/:sessionId/messages', async (req, res) => {
  try {
    const userId = req.user.id || req.user.user_id;
    const sessionId = parseInt(req.params.sessionId, 10);
    if (isNaN(sessionId) || sessionId <= 0) {
      return res.status(400).json({ success: false, message: 'অবৈধ সেশন আইডি।' });
    }

    const [sessions] = await pool.execute(
      'SELECT session_id, title, started_at FROM chat_sessions WHERE session_id = ? AND user_id = ? LIMIT 1',
      [sessionId, userId]
    );
    if (sessions.length === 0) {
      return res.status(404).json({ success: false, message: 'আলোচনা সেশনটি খুঁজে পাওয়া যায়নি।' });
    }

    const [messages] = await pool.execute(
      `SELECT message_id, session_id, sender, message_text, source_title, source_org, is_fallback, sent_at
       FROM chat_messages
       WHERE session_id = ?
       ORDER BY message_id ASC`,
      [sessionId]
    );

    return res.status(200).json({
      success: true,
      session: sessions[0],
      messages: messages.map((m) => ({ ...m, is_fallback: Boolean(m.is_fallback) }))
    });
  } catch (error) {
    console.error('[GET /api/chat/sessions/:id/messages Error]', error);
    return res.status(500).json({ success: false, message: 'চ্যাট বার্তা লোড করতে সমস্যা হয়েছে।' });
  }
});

/**
 * POST /api/chat/message
 * FR-18, FR-19, FR-20, FR-28, FR-29, FR-35:
 * Grounded Bangla agricultural chat with automatic fallback when LLM key is absent/unavailable
 */
router.post('/message', async (req, res) => {
  try {
    const userId = req.user.id || req.user.user_id;
    const { message, session_id } = req.body;

    if (!message || typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({
        success: false,
        message: 'অনুগ্রহ করে আপনার কৃষি বিষয়ক প্রশ্ন লিখুন।'
      });
    }

    const cleanMessage = message.trim().slice(0, 1000);
    let activeSessionId = session_id ? parseInt(session_id, 10) : null;

    if (activeSessionId) {
      const [owned] = await pool.execute(
        'SELECT session_id FROM chat_sessions WHERE session_id = ? AND user_id = ? LIMIT 1',
        [activeSessionId, userId]
      );
      if (owned.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'নির্বাচিত চ্যাট সেশনটি পাওয়া যায়নি।'
        });
      }
    } else {
      const sessionTitle = cleanMessage.length > 50 ? `${cleanMessage.slice(0, 47)}...` : cleanMessage;
      const [newSess] = await pool.execute(
        'INSERT INTO chat_sessions (user_id, title) VALUES (?, ?)',
        [userId, sessionTitle]
      );
      activeSessionId = newSess.insertId;
    }

    // Store user message
    const [userMsgInsert] = await pool.execute(
      `INSERT INTO chat_messages (session_id, sender, message_text, is_fallback)
       VALUES (?, 'USER', ?, 0)`,
      [activeSessionId, cleanMessage]
    );

    // Fetch recent conversation history (last 6 messages before this one) for multi-turn Gemini context
    let recentHistory = [];
    try {
      const [histRows] = await pool.execute(
        `SELECT message_id, sender, message_text, is_fallback
         FROM chat_messages
         WHERE session_id = ? AND message_id < ?
         ORDER BY message_id DESC
         LIMIT 6`,
        [activeSessionId, userMsgInsert.insertId]
      );
      recentHistory = histRows
        .filter((r) => !r.message_id || r.message_id < userMsgInsert.insertId)
        .sort((a, b) => (a.message_id || 0) - (b.message_id || 0))
        .slice(-6);
    } catch {
      recentHistory = [];
    }

    // Fetch farmer profile context for FR-19
    const [profileRows] = await pool.execute(
      `SELECT district, upazila, land_size, soil_type, water_availability, season, budget, farming_goal
       FROM farmer_profiles
       WHERE user_id = ?
       LIMIT 1`,
      [userId]
    );
    const farmProfile = profileRows[0] || null;

    // Search verified knowledge base (FR-20)
    const matchedDocs = await retrieveKnowledgeDocuments(cleanMessage);

    let replyText = '';
    let sourceTitle = null;
    let sourceOrg = null;
    let isFallback = false;
    let usedLlm = false;

    if (matchedDocs.length > 0) {
      const topDoc = matchedDocs[0];
      sourceTitle = topDoc.title;
      sourceOrg = topDoc.source;

      const llmResult = await generateGroundedLlmResponse(cleanMessage, matchedDocs, farmProfile, recentHistory);
      if (llmResult.text) {
        replyText = llmResult.text;
        usedLlm = true;
        isFallback = false;
      } else {
        // FR-28: Graceful fallback returning curated Bangla knowledge entry directly with source attribution (FR-29)
        isFallback = true;
        const contextPrefix = farmProfile && farmProfile.district
          ? `আপনার খামার প্রোফাইল (${farmProfile.district}, ${farmProfile.soil_type || 'দোআঁশ'} মাটি, ${farmProfile.season || 'রবি'} মৌসুম) বিবেচনায় আমাদের যাচাইকৃত কৃষি তথ্যভাণ্ডার থেকে প্রাসঙ্গিক পরামর্শ:\n\n`
          : 'আমাদের যাচাইকৃত কৃষি তথ্যভাণ্ডার থেকে প্রাপ্ত প্রাসঙ্গিক পরামর্শ:\n\n';
        replyText = `${contextPrefix}📌 ${topDoc.title}\n\n${topDoc.content}`;
        if (matchedDocs.length > 1) {
          replyText += `\n\nআরও সম্পর্কিত বিষয়: ${matchedDocs[1].title} (${matchedDocs[1].source})`;
        }
      }
    } else {
      const eligible = isEligibleForLlm(cleanMessage);
      const llmResult = eligible
        ? await generateGroundedLlmResponse(cleanMessage, [], farmProfile, recentHistory)
        : { text: null, nonAgri: false, model: null };

      if (llmResult.text) {
        replyText = llmResult.text;
        usedLlm = true;
        isFallback = false;
        sourceTitle = 'Gemini AI কৃষি সহায়ক (DAE / BARI মানদণ্ড)';
        sourceOrg = 'Google Gemini AI + agroWish';
      } else {
        const localFallback = eligible && !llmResult.nonAgri
          ? buildLocalAgriculturalFallback(cleanMessage, farmProfile)
          : null;

        if (localFallback) {
          replyText = localFallback;
          usedLlm = false;
          isFallback = false;
          sourceTitle = 'agroWish স্থানীয় কৃষি তথ্যভাণ্ডার (DAE / BARI / BRRI)';
          sourceOrg = 'DAE / BARI / BRRI (agroWish)';
        } else {
          // FR-35: No match safe fallback
          isFallback = true;
          replyText =
            'তথ্য পাওয়া যায়নি, উপজেলা কৃষি কর্মকর্তার পরামর্শ নিন।\n\n' +
            'দুঃখিত, আপনার প্রশ্নটির সাথে সরাসরি সামঞ্জস্যপূর্ণ তথ্য আমাদের যাচাইকৃত কৃষি তথ্যভাণ্ডারে খুঁজে পাওয়া যায়নি। ' +
            'সঠিক রোগ নির্ণয় ও ফসল ব্যবস্থাপনার জন্য অনুগ্রহ করে আপনার স্থানীয় উপজেলা কৃষি অফিস (DAE) অথবা নিকটস্থ উপ-সহকারী কৃষি কর্মকর্তার পরামর্শ নিন।';
        }
      }
    }

    const [botMsgInsert] = await pool.execute(
      `INSERT INTO chat_messages (session_id, sender, message_text, source_title, source_org, is_fallback)
       VALUES (?, 'ASSISTANT', ?, ?, ?, ?)`,
      [activeSessionId, replyText, sourceTitle, sourceOrg, isFallback ? 1 : 0]
    );

    return res.status(200).json({
      success: true,
      session_id: activeSessionId,
      used_llm: usedLlm,
      is_fallback: isFallback,
      user_message: {
        message_id: userMsgInsert.insertId,
        session_id: activeSessionId,
        sender: 'USER',
        message_text: cleanMessage
      },
      assistant_message: {
        message_id: botMsgInsert.insertId,
        session_id: activeSessionId,
        sender: 'ASSISTANT',
        message_text: replyText,
        source_title: sourceTitle,
        source_org: sourceOrg,
        is_fallback: isFallback
      },
      matched_documents: matchedDocs.map((d) => ({
        doc_id: d.doc_id,
        title: d.title,
        source: d.source,
        category: d.category
      }))
    });
  } catch (error) {
    console.error('[POST /api/chat/message Error]', error);
    return res.status(500).json({
      success: false,
      message: 'সহায়ক বার্তা প্রক্রিয়াকরণে সার্ভারে ত্রুটি দেখা দিয়েছে।'
    });
  }
});

module.exports = router;
