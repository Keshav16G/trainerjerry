/**
 * Trainer Jerry — API Proxy Server
 * ─────────────────────────────────
 * Zero external dependencies — uses only Node.js built-ins.
 */

'use strict';

const http  = require('http');
const https = require('https');
const url   = require('url');
const fs    = require('fs');
const path  = require('path');

// ── Load .env if present
const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
  fs.readFileSync(envPath, 'utf8').split('\n').forEach(line => {
    const trimmed = line.trim();
    // BUG 5 FIX: Skip blank lines and comment lines (including those containing '=')
    if (!trimmed || trimmed.startsWith('#')) return;
    const [k, ...v] = trimmed.split('=');
    if (k && v.length) process.env[k.trim()] = v.join('=').trim();
  });
}

// BUG 3 FIX: Default port 3000 — matches frontend default in index.html
const PORT = process.env.PORT || 3000;

// ── API KEYS — read from environment only; no hardcoded fallbacks (BUG 2 FIX)
const KEYS = {
  groq:        process.env.GROQ_KEY        || '',
  openai:      process.env.OPENAI_KEY      || '',
  spoonacular: process.env.SPOONACULAR_KEY || '',
  edamamId:    process.env.EDAMAM_APP_ID   || '',
  edamamKey:   process.env.EDAMAM_APP_KEY  || '',
};

// ── Supabase config — stored server-side, served to app
const SUPABASE_CFG = {
  supabaseUrl:     process.env.SUPABASE_URL      || '',
  supabaseAnonKey: process.env.SUPABASE_ANON_KEY || '',
};

// BUG 11 FIX: Cache with max-size cap + TTL eviction to prevent unbounded memory growth
const BOOKS_CACHE = new Map();
const BOOKS_CACHE_TTL_MS   = 10 * 60 * 1000; // 10 min fresh TTL
const BOOKS_CACHE_MAX_SIZE = 200;

function booksCachePrune() {
  const now = Date.now();
  for (const [key, entry] of BOOKS_CACHE) {
    if (now - entry.ts > BOOKS_CACHE_TTL_MS * 3) BOOKS_CACHE.delete(key);
  }
  if (BOOKS_CACHE.size > BOOKS_CACHE_MAX_SIZE) {
    const sorted = [...BOOKS_CACHE.entries()].sort((a, b) => a[1].ts - b[1].ts);
    sorted.slice(0, BOOKS_CACHE.size - BOOKS_CACHE_MAX_SIZE).forEach(([k]) => BOOKS_CACHE.delete(k));
  }
}

// BUG 8 FIX: Cache static HTML in memory — avoids blocking sync read on every request
let _staticHtml = null;
function getStaticHtml() {
  if (_staticHtml === null) {
    const filePath = path.join(__dirname, 'public', 'index.html');
    if (!fs.existsSync(filePath)) {
      // Fallback to www/index.html if public/index.html doesn't exist (Capacitor structure)
      const wwwPath = path.join(__dirname, '..', 'www', 'index.html');
      if (fs.existsSync(wwwPath)) return fs.readFileSync(wwwPath);
      return null;
    }
    _staticHtml = fs.readFileSync(filePath);
  }
  return _staticHtml;
}



function corsHeaders() {
  return {
    'Access-Control-Allow-Origin':  '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-api-key',
    'Access-Control-Max-Age':       '86400',
  };
}

// BUG 9 FIX: Wraps readBody in try/catch so body-too-large and stream errors
// return clean 413/400 responses instead of crashing with an unhandled rejection.
async function parseBody(req, res) {
  let raw;
  try {
    raw = await readBody(req);
  } catch(e) {
    const status = e.message.includes('too large') ? 413 : 400;
    jsonRes(res, status, { error: e.message });
    return null;
  }
  if (!raw || !raw.trim()) {
    jsonRes(res, 400, { error: 'Request body is required.' });
    return null;
  }
  try {
    return JSON.parse(raw);
  } catch(e) {
    jsonRes(res, 400, { error: 'Invalid JSON body: ' + e.message });
    return null;
  }
}

// FIX 15: Body size limit — reject requests over 10MB
function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    const LIMIT = 10 * 1024 * 1024; // 10MB
    req.on('data', c => {
      size += c.length;
      if (size > LIMIT) {
        req.destroy();
        return reject(new Error('Request body too large (max 10MB).'));
      }
      // Normalise to Buffer so Buffer.concat never throws on string chunks
      chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c));
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function jsonRes(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    ...corsHeaders(),
    'Content-Type':   'application/json',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

// FIX 18: 30s timeout on all outbound HTTPS calls
function proxyHttps(options, bodyStr) {
  return new Promise((resolve, reject) => {
    const req = https.request(options, response => {
      const chunks = [];
      response.on('data', c => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)));
      response.on('end', () => {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve({ status: response.statusCode, body: raw, headers: response.headers });
      });
    });
    req.setTimeout(30000, () => {
      req.destroy(new Error('Request timed out after 30 seconds.'));
    });
    req.on('error', reject);
    if (bodyStr) req.write(bodyStr);
    req.end();
  });
}

// FIX 9/bonus: hasApiKey — shared validation, rejects placeholders
const hasApiKey = k => !!(k && k.length > 5 && !k.includes('demo') && !k.includes('add-your') && !k.includes('optional'));

function log(method, pathname, status) {
  const ts = new Date().toISOString().slice(11, 19);
  const color = status >= 400 ? '\x1b[31m' : status >= 300 ? '\x1b[33m' : '\x1b[32m';
  console.log(`${ts} ${color}${status}\x1b[0m ${method} ${pathname}`);
}

// BUG 10 FIX: Escape key names before inserting into RegExp — prevents ReDoS / wrong-line matches
function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Persist updated keys to .env file so they survive restarts
function persistEnv(updates) {
  try {
    let content = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '';
    Object.entries(updates).forEach(([key, value]) => {
      // BUG 10 FIX: Use escaped key name to avoid regex injection
      const re = new RegExp(`^${escapeRegex(key)}=.*$`, 'm');
      if (re.test(content)) {
        content = content.replace(re, `${key}=${value}`);
      } else {
        content = content.trimEnd() + `\n${key}=${value}\n`;
      }
    });
    fs.writeFileSync(envPath, content, 'utf8');
  } catch(e) {
    console.warn('  Warning: Could not persist keys to .env:', e.message);
  }
}

// ──────────────────────────────────────────────────────────
//  ROUTE HANDLERS
// ──────────────────────────────────────────────────────────

/** POST /api/keys — Save API keys at runtime */
async function handleSaveKeys(req, res) {
  try {
    const body = await parseBody(req, res);
    if (!body) return;
    const envUpdates = {};
    if (body.openai)      { KEYS.openai      = body.openai;      envUpdates.OPENAI_KEY      = body.openai; }
    if (body.groq)        { KEYS.groq        = body.groq;        envUpdates.GROQ_KEY        = body.groq; }
    if (body.spoonacular) { KEYS.spoonacular = body.spoonacular; envUpdates.SPOONACULAR_KEY = body.spoonacular; }
    if (body.edamamId)    { KEYS.edamamId    = body.edamamId;    envUpdates.EDAMAM_APP_ID   = body.edamamId; }
    if (body.edamamKey)   { KEYS.edamamKey   = body.edamamKey;   envUpdates.EDAMAM_APP_KEY  = body.edamamKey; }
    if (Object.keys(envUpdates).length) persistEnv(envUpdates);
    jsonRes(res, 200, {
      ok: true,
      configured: {
        openai:      hasApiKey(KEYS.openai),
        groq:        hasApiKey(KEYS.groq),
        spoonacular: hasApiKey(KEYS.spoonacular),
        edamam:      hasApiKey(KEYS.edamamId) && hasApiKey(KEYS.edamamKey),
      }
    });
  } catch(e) {
    jsonRes(res, 400, { error: e.message });
  }
}

/** GET /api/keys — Return configured API keys status */
function handleGetKeys(req, res) {
  jsonRes(res, 200, {
    configured: {
      groq:        hasApiKey(KEYS.groq),
      openai:      hasApiKey(KEYS.openai),
      spoonacular: hasApiKey(KEYS.spoonacular),
      edamam:      hasApiKey(KEYS.edamamId) && hasApiKey(KEYS.edamamKey),
    },
    keys: {
      groq:        hasApiKey(KEYS.groq) ? '***' + KEYS.groq.slice(-4) : null,
      openai:      hasApiKey(KEYS.openai) ? '***' + KEYS.openai.slice(-4) : null,
      spoonacular: hasApiKey(KEYS.spoonacular) ? '***' + KEYS.spoonacular.slice(-4) : null,
      edamamId:    hasApiKey(KEYS.edamamId) ? 'configured' : null,
      edamamKey:   hasApiKey(KEYS.edamamKey) ? 'configured' : null,
    }
  });
}

/** GET /api/status */
function handleStatus(req, res) {
  jsonRes(res, 200, {
    server:  'Trainer Jerry API Proxy',
    version: '1.1.1',
    services: {
      openai:      hasApiKey(KEYS.openai),
      groq:        hasApiKey(KEYS.groq),
      spoonacular: hasApiKey(KEYS.spoonacular),
      edamam:      hasApiKey(KEYS.edamamId) && hasApiKey(KEYS.edamamKey),
    }
  });
}

/** POST /api/vision — GPT-4o Vision food analysis */
async function handleVision(req, res) {
  try {
    const body = await parseBody(req, res);
    if (!body) return;
    const key = KEYS.openai;

    // FIX 9: Reject placeholder keys
    if (!hasApiKey(key)) return jsonRes(res, 401, { error: 'OpenAI key not configured. Add it in Profile → AI Integration Settings.' });

    const { image_base64, mime_type = 'image/jpeg' } = body;
    if (!image_base64) return jsonRes(res, 400, { error: 'image_base64 is required.' });

    // FIX 19: Whitelist mime_type — never trust client-supplied MIME
    const safeType = ['image/jpeg','image/png','image/webp','image/gif'].includes(mime_type)
      ? mime_type : 'image/jpeg';

    const systemPrompt = `You are a professional nutritionist and food recognition AI. Analyse the food image provided and return ONLY a valid JSON object — no markdown, no backticks, no preamble. Use this exact schema:
{
  "primary_food": "Specific food name",
  "alternatives": ["Alternative 1", "Alternative 2"],
  "confidence": 88,
  "portion_estimate": "200g (approximately 1 serving)",
  "ingredients": ["ingredient1", "ingredient2", "ingredient3"],
  "nutrition": {
    "calories": 320,
    "protein_g": 28.5,
    "carbohydrates_g": 32.0,
    "fat_g": 8.2,
    "fibre_g": 2.1,
    "sugar_g": 3.4,
    "saturated_fat_g": 1.8,
    "vitamins": {
      "vitamin_a_mcg": 45, "vitamin_b1_mg": 0.18, "vitamin_b2_mg": 0.22,
      "vitamin_b3_mg": 8.5, "vitamin_b6_mg": 0.6, "vitamin_b12_mcg": 0.8,
      "vitamin_c_mg": 12, "vitamin_d_mcg": 0.4, "vitamin_e_mg": 1.2, "folate_mcg": 28
    },
    "minerals": {
      "calcium_mg": 35, "iron_mg": 1.8, "magnesium_mg": 42, "phosphorus_mg": 280,
      "potassium_mg": 380, "sodium_mg": 120, "zinc_mg": 2.4, "selenium_mcg": 28
    }
  },
  "nutrition_score": 78,
  "score_label": "Good nutritional balance with high protein"
}
Base estimates on typical serving sizes and standard nutritional databases. Be accurate and specific.`;

    const payload = JSON.stringify({
      model: 'gpt-4o',
      max_tokens: 1200,
      messages: [{
        role: 'user',
        content: [
          {
            type: 'image_url',
            image_url: { url: `data:${safeType};base64,${image_base64}`, detail: 'high' }
          },
          { type: 'text', text: body.prompt || systemPrompt }
        ]
      }]
    });

    const result = await proxyHttps({
      hostname: 'api.openai.com',
      path:     '/v1/chat/completions',
      method:   'POST',
      headers:  {
        'Content-Type':   'application/json',
        'Authorization':  'Bearer ' + key,
        'Content-Length': Buffer.byteLength(payload),
      }
    }, payload);

    if (result.status !== 200) {
      let errMsg = 'OpenAI API error ' + result.status;
      if (result.status === 429) {
        errMsg = 'Vision API is rate-limited right now. Please wait 30-60 seconds and try again.';
      }
      try { errMsg = JSON.parse(result.body)?.error?.message || errMsg; } catch(e) {}
      return jsonRes(res, result.status, { error: errMsg });
    }

    const data = JSON.parse(result.body);
    const raw  = data.choices?.[0]?.message?.content || '';
    const cleaned = raw.replace(/```json|```/g, '').trim();
    let nutrition;
    try { nutrition = JSON.parse(cleaned); }
    catch(pe) { return jsonRes(res, 500, { error: 'Failed to parse nutritional data. Please try again.' }); }

    jsonRes(res, 200, { ok: true, result: nutrition });

  } catch(e) {
    jsonRes(res, 500, { error: e.message || 'Vision analysis failed.' });
  }
}

/** POST /api/chat — AI Coach via Groq or OpenAI */
async function handleChat(req, res) {
  try {
    const body = await parseBody(req, res);
    if (!body) return;
    const { messages } = body;
    if (!messages?.length) return jsonRes(res, 400, { error: 'messages array is required.' });

    const groqKey   = KEYS.groq;
    const openaiKey = KEYS.openai;

    // FIX 9 (chat equivalent): validate key before use
    const useGroq = hasApiKey(groqKey);
    const useOpenAI = hasApiKey(openaiKey);

    if (!useGroq && !useOpenAI) {
      return jsonRes(res, 401, { error: 'No AI key configured. Add a Groq or OpenAI key in Profile → AI Integration Settings.' });
    }

    // FIX 17 (server-side): cap max_tokens — client cannot send unlimited
    const maxTokens = Math.min(body.max_tokens || 800, 2000);

    // FIX 6: Use current Groq model (llama3-8b-8192 was deprecated)
    const payload = JSON.stringify({
      model:      useGroq ? (body.model || 'llama-3.3-70b-versatile') : 'gpt-4o-mini',
      max_tokens: maxTokens,
      messages,
    });

    const result = await proxyHttps({
      hostname: useGroq ? 'api.groq.com' : 'api.openai.com',
      // BUG 4 FIX: Groq uses /openai/v1/... OpenAI uses /v1/... — different base paths
      path:     useGroq ? '/openai/v1/chat/completions' : '/v1/chat/completions',
      method:   'POST',
      headers:  {
        'Content-Type':   'application/json',
        'Authorization':  'Bearer ' + (useGroq ? groqKey : openaiKey),
        'Content-Length': Buffer.byteLength(payload),
      }
    }, payload);

    // FIX: Map HTTP status codes to user-friendly messages
    if (result.status !== 200) {
      let errMsg;
      switch(result.status) {
        case 401: errMsg = 'Invalid API key. Go to Profile → AI Integration Settings and re-enter your key.'; break;
        case 429: errMsg = 'Rate limit reached. Please wait a moment and try again.'; break;
        case 400: errMsg = 'AI model not available. Please check your key at console.groq.com.'; break;
        case 502:
        case 503: errMsg = 'AI service temporarily unavailable. Please try again in a few seconds.'; break;
        default:
          try { errMsg = JSON.parse(result.body)?.error?.message || ('API error ' + result.status); }
          catch(e) { errMsg = 'API error ' + result.status; }
      }
      return jsonRes(res, result.status, { error: errMsg });
    }

    res.writeHead(200, { ...corsHeaders(), 'Content-Type': 'application/json' });
    res.end(result.body);

  } catch(e) {
    jsonRes(res, 500, { error: e.message || 'Chat request failed.' });
  }
}

/** GET /api/nutrition?query=grilled+chicken */
async function handleNutrition(req, res) {
  try {
    const parsed = url.parse(req.url, true);
    const query  = parsed.query.query || '';
    if (!query) return jsonRes(res, 400, { error: 'query parameter is required.' });

    // FIX bonus: validate Spoonacular key like other endpoints
    if (!hasApiKey(KEYS.spoonacular)) return jsonRes(res, 401, { error: 'Spoonacular key not configured.' });

    const encodedQuery = encodeURIComponent(query);
    const result = await proxyHttps({
      hostname: 'spoonacular-recipe-food-nutrition-v1.p.rapidapi.com',
      path:     `/recipes/guessNutrition?title=${encodedQuery}`,
      method:   'GET',
      headers:  {
        'Content-Type':    'application/json',
        'x-rapidapi-host': 'spoonacular-recipe-food-nutrition-v1.p.rapidapi.com',
        'x-rapidapi-key':  KEYS.spoonacular,
      }
    });

    if (result.status !== 200) {
      let errMsg = 'Spoonacular API error ' + result.status;
      try { errMsg = JSON.parse(result.body)?.message || errMsg; } catch(e) {}
      return jsonRes(res, result.status, { error: errMsg });
    }

    const data = JSON.parse(result.body);
    const normalised = {
      calories:        data.calories?.value    || 0,
      protein_g:       data.protein?.value     || 0,
      carbohydrates_g: data.carbs?.value       || 0,
      fat_g:           data.fat?.value         || 0,
      _source:         'spoonacular'
    };
    jsonRes(res, 200, { ok: true, result: normalised, raw: data });

  } catch(e) {
    jsonRes(res, 500, { error: e.message || 'Nutrition lookup failed.' });
  }
}

/** GET /api/recipes?query=chicken&diet=vegetarian */
async function handleRecipes(req, res) {
  try {
    const parsed = url.parse(req.url, true);
    const { query = '', tags = '' } = parsed.query;

    // FIX 22: Sanitise number and diet params to prevent URL injection
    const safeNumber = Math.min(Math.max(parseInt(parsed.query.number) || 6, 1), 12);
    const safeDiet   = (parsed.query.diet || '').replace(/[^a-zA-Z-]/g, '');

    if (!hasApiKey(KEYS.spoonacular)) return jsonRes(res, 401, { error: 'Spoonacular key not configured.' });

    let apiPath;
    if (query) {
      apiPath = `/recipes/complexSearch?query=${encodeURIComponent(query)}&number=${safeNumber}&addRecipeNutrition=true${safeDiet ? '&diet=' + safeDiet : ''}`;
    } else {
      apiPath = `/recipes/random?number=${safeNumber}${tags ? '&tags=' + encodeURIComponent(tags) : ''}`;
    }

    const result = await proxyHttps({
      hostname: 'spoonacular-recipe-food-nutrition-v1.p.rapidapi.com',
      path:     apiPath,
      method:   'GET',
      headers:  {
        'Content-Type':    'application/json',
        'x-rapidapi-host': 'spoonacular-recipe-food-nutrition-v1.p.rapidapi.com',
        'x-rapidapi-key':  KEYS.spoonacular,
      }
    });

    if (result.status !== 200) {
      let errMsg = 'Spoonacular API error ' + result.status;
      try { errMsg = JSON.parse(result.body)?.message || errMsg; } catch(e) {}
      return jsonRes(res, result.status, { error: errMsg });
    }

    res.writeHead(200, { ...corsHeaders(), 'Content-Type': 'application/json' });
    res.end(result.body);

  } catch(e) {
    jsonRes(res, 500, { error: e.message || 'Recipe search failed.' });
  }
}

/** GET /api/edamam?query=apple */
async function handleEdamam(req, res) {
  try {
    const parsed = url.parse(req.url, true);
    const query  = parsed.query.query || '';
    if (!query) return jsonRes(res, 400, { error: 'query parameter is required.' });

    // FIX bonus: validate Edamam keys like other endpoints
    if (!hasApiKey(KEYS.edamamId) || !hasApiKey(KEYS.edamamKey)) {
      return jsonRes(res, 401, { error: 'Edamam keys not configured.' });
    }

    const result = await proxyHttps({
      hostname: 'api.edamam.com',
      path:     `/api/nutrition-data?app_id=${KEYS.edamamId}&app_key=${KEYS.edamamKey}&ingr=${encodeURIComponent(query)}`,
      method:   'GET',
      headers:  { 'Content-Type': 'application/json' }
    });

    if (result.status !== 200) {
      return jsonRes(res, result.status, { error: 'Edamam API error ' + result.status });
    }

    res.writeHead(200, { ...corsHeaders(), 'Content-Type': 'application/json' });
    res.end(result.body);

  } catch(e) {
    jsonRes(res, 500, { error: e.message || 'Edamam lookup failed.' });
  }
}

/** GET /api/books/search?q=query */
async function handleBooksSearch(req, res) {
  try {
    const parsed = url.parse(req.url, true);
    const query  = (parsed.query.q || '').trim();
    if (!query) return jsonRes(res, 400, { error: 'q parameter is required.' });

    // BUG 11 FIX: Call prune before processing new search
    booksCachePrune();

    const cacheKey = query.toLowerCase();
    const cached = BOOKS_CACHE.get(cacheKey);
    if (cached && (Date.now() - cached.ts) < BOOKS_CACHE_TTL_MS) {
      return jsonRes(res, 200, { ok: true, books: cached.books, cached: true });
    }

    const encodedQuery = encodeURIComponent(query);
    const result = await proxyHttps({
      hostname: 'www.googleapis.com',
      path:     `/books/v1/volumes?q=${encodedQuery}&maxResults=6&printType=books`,
      method:   'GET',
      headers:  { 'Content-Type': 'application/json' }
    });

    if (result.status !== 200) {
      // If Google Books is rate-limiting, serve stale cache when possible.
      if (result.status === 429 && cached?.books?.length) {
        return jsonRes(res, 200, {
          ok: true,
          books: cached.books,
          cached: true,
          stale: true
        });
      }
      return jsonRes(res, result.status, { error: 'Google Books API error ' + result.status });
    }

    const data = JSON.parse(result.body);
    const books = (data.items || []).map(item => {
      const vol = item.volumeInfo || {};
      return {
        id:          item.id,
        title:       vol.title || 'Unknown',
        authors:     vol.authors || [],
        thumbnail:   vol.imageLinks?.thumbnail || '',
        link:        vol.previewLink || '',
        description: vol.description || ''
      };
    });

    BOOKS_CACHE.set(cacheKey, { ts: Date.now(), books });

    jsonRes(res, 200, { ok: true, books });

  } catch(e) {
    jsonRes(res, 500, { error: e.message || 'Book search failed.' });
  }
}

/** GET /api/auth/config */
function handleGetAuthConfig(req, res) {
  jsonRes(res, 200, {
    supabaseUrl:      SUPABASE_CFG.supabaseUrl,
    supabaseAnonKey:  SUPABASE_CFG.supabaseAnonKey,
    supabaseConfigured: !!(SUPABASE_CFG.supabaseUrl && SUPABASE_CFG.supabaseAnonKey),
    openaiConfigured: hasApiKey(KEYS.openai),
    edamamConfigured: hasApiKey(KEYS.edamamId) && hasApiKey(KEYS.edamamKey),
  });
}

/** POST /api/auth/config */
async function handleSetAuthConfig(req, res) {
  try {
    const body = await parseBody(req, res);
    if (!body) return;
    const envUpdates = {};
    if (body.supabaseUrl)     { SUPABASE_CFG.supabaseUrl     = body.supabaseUrl;     envUpdates.SUPABASE_URL      = body.supabaseUrl; }
    if (body.supabaseAnonKey) { SUPABASE_CFG.supabaseAnonKey = body.supabaseAnonKey; envUpdates.SUPABASE_ANON_KEY = body.supabaseAnonKey; }
    if (Object.keys(envUpdates).length) persistEnv(envUpdates);
    jsonRes(res, 200, { ok: true, configured: !!(SUPABASE_CFG.supabaseUrl && SUPABASE_CFG.supabaseAnonKey) });
  } catch(e) {
    jsonRes(res, 400, { error: e.message });
  }
}

// BUG 13 FIX: Not async — body is purely synchronous; removed unreachable try/catch
/** GET /auth/apple/callback */
function handleAppleCallback(req, res) {
  res.writeHead(200, { 'Content-Type': 'text/html' });
  res.end('<html><body><script>window.close();</script><p>Authentication complete. You may close this window.</p></body></html>');
}

/** Serve static index.html */
function serveStatic(req, res) {
  // BUG 8 FIX: Use the memory cache if available
  const content = getStaticHtml();
  if (!content) {
    return jsonRes(res, 404, { error: 'index.html not found.' });
  }
  res.writeHead(200, {
    ...corsHeaders(),
    'Content-Type':   'text/html; charset=utf-8',
    'Content-Length': content.length,
  });
  res.end(content);
}

// ──────────────────────────────────────────────────────────
//  ROUTER
// ──────────────────────────────────────────────────────────

const server = http.createServer(async (req, res) => {
  const parsed   = url.parse(req.url);
  const pathname = parsed.pathname;
  const method   = req.method.toUpperCase();

  if (method === 'OPTIONS') {
    res.writeHead(204, corsHeaders());
    res.end();
    log(method, pathname, 204);
    return;
  }

  // FIX: Wrapper captures real response status for accurate logging
  const origWriteHead = res.writeHead.bind(res);
  let _status = 200;
  res.writeHead = (status, headers) => { _status = status; return origWriteHead(status, headers); };

  try {
    if (pathname === '/' || pathname === '/index.html') {
      serveStatic(req, res);
    } else if (pathname === '/favicon.ico') {
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end('⚡');
    } else if (pathname === '/api/status' && method === 'GET') {
      handleStatus(req, res);
    } else if (pathname === '/api/keys' && method === 'GET') {
      handleGetKeys(req, res);
    } else if (pathname === '/api/keys' && method === 'POST') {
      await handleSaveKeys(req, res);
    } else if (pathname === '/api/vision' && method === 'POST') {
      await handleVision(req, res);
    } else if (pathname === '/api/chat' && method === 'POST') {
      await handleChat(req, res);
    } else if (pathname === '/api/nutrition' && method === 'GET') {
      await handleNutrition(req, res);
    } else if (pathname === '/api/recipes' && method === 'GET') {
      await handleRecipes(req, res);
    } else if (pathname === '/api/edamam' && method === 'GET') {
      await handleEdamam(req, res);
    } else if (pathname === '/api/books/search' && method === 'GET') {
      await handleBooksSearch(req, res);
    } else if (pathname === '/api/auth/config' && method === 'GET') {
      handleGetAuthConfig(req, res);
    } else if (pathname === '/api/auth/config' && method === 'POST') {
      await handleSetAuthConfig(req, res);
    } else if (pathname === '/auth/apple/callback') {
      handleAppleCallback(req, res);
    } else {
      jsonRes(res, 404, { error: `Route not found: ${method} ${pathname}` });
    }
  } catch(e) {
    jsonRes(res, 500, { error: 'Internal server error: ' + e.message });
    console.error(e);
  }

  log(method, pathname, _status);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('\n  ╔══════════════════════════════════════════╗');
  console.log(`  ║   Trainer Jerry  •  Port ${PORT}              ║`);
  console.log('  ╚══════════════════════════════════════════╝\n');

  if (!process.env.GROQ_KEY) {
    console.log('  \x1b[33m⚠  Using built-in Groq key. Add GROQ_KEY=your_key to server/.env to use your own.\x1b[0m');
    console.log('  \x1b[33m   Get a free key at: https://console.groq.com\x1b[0m\n');
  }

  const services = [
    ['Groq (AI Coach)',   hasApiKey(KEYS.groq)],
    ['OpenAI (Vision)',   hasApiKey(KEYS.openai)],
    ['Spoonacular',       hasApiKey(KEYS.spoonacular)],
    ['Edamam',            hasApiKey(KEYS.edamamId) && hasApiKey(KEYS.edamamKey)],
    ['Supabase Auth',     !!(SUPABASE_CFG.supabaseUrl && SUPABASE_CFG.supabaseAnonKey)],
  ];
  services.forEach(([name, ok]) => {
    const col = ok ? '\x1b[32m' : '\x1b[90m';
    console.log(`  ${col}${ok ? '●' : '○'}\x1b[0m  ${name.padEnd(22)} ${ok ? 'Active' : 'Not configured'}`);
  });
  console.log('\n  App:    http://localhost:' + PORT);
  console.log('  Status: http://localhost:' + PORT + '/api/status');
  console.log('\n  Listening for requests…\n');
});

server.on('error', err => {
  if (err.code === 'EADDRINUSE') {
    console.error(`\n  Port ${PORT} is already in use. Set a different port:\n  PORT=3001 node server.js\n`);
  } else {
    console.error('\n  Server error:', err.message);
  }
  process.exit(1);
});
