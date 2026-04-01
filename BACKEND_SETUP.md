# Backend Setup & Configuration Guide

## 🔧 Backend Overview

Your backend is a **Node.js proxy server** that:
- Handles all API calls securely (keys never exposed to client)
- Proxies requests to external APIs (Groq, OpenAI, Spoonacular, Edamam)
- Manages rate limiting and caching
- Serves Supabase authentication config to the app

**Location:** `server/server.js`  
**Port:** 3000 (configurable via PORT env var)

---

## 📦 Setup Instructions

### Step 1: Install Dependencies

```bash
cd server
npm install
```

This installs minimal dependencies. No external deps for API proxying (uses Node.js built-ins).

### Step 2: Configure Environment Variables

Create/Edit `server/.env`:

```env
# Server Port
PORT=3000

# ── AI Chat (Required for /api/chat)
# Free tier: https://console.groq.com
GROQ_KEY=gsk_your_groq_key_here

# ── Food Vision (Required for /api/vision)
# Get from: https://platform.openai.com/account/api-keys
OPENAI_KEY=sk-proj-your_openai_key_here

# ── Recipes & Nutrition (Required for /api/recipes, /api/nutrition)
# Get from: https://spoonacular.com/food-api
SPOONACULAR_KEY=your_spoonacular_key_here

# ── Detailed Nutrition (Required for /api/edamam)
# Get from: https://developer.edamam.com/
EDAMAM_APP_ID=your_edamam_id_here
EDAMAM_APP_KEY=your_edamam_key_here

# ── Google/GitHub Auth (Required for Google login in app)
# Get from: https://supabase.com
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your_supabase_anon_key_here
```

### Step 3: Start Server

```bash
npm start
# or
npm run dev

# Expected output:
╔══════════════════════════════════════════╗
║   Trainer Jerry  •  Port 3000              ║
╚══════════════════════════════════════════╝

● Groq (AI Coach)               Active
● OpenAI (Vision)              Active
● Spoonacular                  Active
● Edamam                       Active
● Supabase Auth                Active

App:    http://localhost:3000
Status: http://localhost:3000/api/status
```

### Step 4: Test Connection

```bash
# Get server status
curl http://localhost:3000/api/status

# Response should show which services are configured
```

---

## 🔑 Getting Your API Keys

### 1. Groq (AI Chat) - ⭐ FREE

```
Website: https://console.groq.com
Steps:
1. Sign up (free account)
2. Go to API Keys
3. Create new key
4. Copy to GROQ_KEY in .env
```

**Why it's good:**
- ✅ Completely free
- ✅ Fast inference
- ✅ 14,400 requests/day free tier
- ✅ Great for ChatGPT alternative

### 2. OpenAI (Food Vision)

```
Website: https://platform.openai.com/account/api-keys
Steps:
1. Sign up or login
2. Go to API Keys
3. Create new key
4. Add billing (required, ~$5 setup)
5. Copy to OPENAI_KEY in .env
```

**Costs:**
- $0.01 per image for vision
- $0.003 per 1k tokens for text

### 3. Spoonacular (Recipes)

```
Website: https://spoonacular.com/food-api
Steps:
1. Sign up (free account)
2. Go to Pricing
3. Choose free tier (5,000 API calls/month)
4. Find API Key
5. Copy to SPOONACULAR_KEY in .env
```

**Free Tier:**
- 5,000 requests/month
- Great for recipe/nutrition data

### 4. Edamam (Detailed Nutrition)

```
Website: https://developer.edamam.com/
Steps:
1. Sign up
2. Create application → Food Database
3. Get Application ID and Key
4. Copy both to EDAMAM_APP_ID and EDAMAM_APP_KEY
```

**Free Tier:**
- 200 requests/day
- Comprehensive nutrition database

### 5. Supabase (Google Login)

```
Website: https://supabase.com
Steps:
1. Sign up (free)
2. Create new project
3. Copy URL and Anon Key
4. Fill SUPABASE_URL and SUPABASE_ANON_KEY
5. Enable Google as Auth Provider
```

**Setup Google OAuth:**
1. Go to Project → Authentication → Providers
2. Enable Google
3. Add your Google Cloud credentials
4. Add OAuth redirect: `com.trainerjerry://login-callback`

---

## 🚀 Running Different Scenarios

### Scenario 1: Local Development

```bash
# Terminal 1: Start backend
cd server
npm start

# Terminal 2: Build and run Android app
flutter build apk
flutter install
```

**Use emulator with:** `http://10.0.2.2:3000`

### Scenario 2: Real Device Testing

```bash
# Find your PC IP
ipconfig  # Windows
ifconfig  # Mac/Linux

# Update ApiService.java:
# private static final String BASE_URL = "http://192.168.X.X:3000";

# Make sure phone is on same WiFi
# Build and install
flutter build apk
adb install build/app/outputs/apk/release/app-release.apk
```

### Scenario 3: Production Deployment

```bash
# Use a cloud server (AWS EC2, DigitalOcean, Heroku)
# Set environment variables on server
# Run: npm start

# Update Android app to use server IP/domain
```

---

## 🔐 Security Best Practices

### 1. Never Commit .env

```bash
# Already in .gitignore
git status
# .env should NOT appear here
```

### 2. Rotate Keys Regularly

```
Every 3 months:
- Regenerate OpenAI key
- Regenerate Spoonacular key
- Regenerate Supabase key
- Update server/.env
- Restart backend
```

### 3. Monitor API Usage

```
Each API provider has a dashboard to monitor:
- Requests/day
- Costs
- Error rates

Set up alerts if usage spikes unexpectedly.
```

### 4. Rate Limiting

Backend already implements rate limiting via HTTP timeouts:
- 30 second timeout per request
- 10MB body size limit
- Handles 429 errors gracefully

---

## 📊 API Endpoints Implemented

| Method | Path | Purpose | Auth |
|--------|------|---------|------|
| POST | `/api/chat` | AI chat via Groq | GROQ_KEY |
| POST | `/api/vision` | Food analysis (GPT-4o) | OPENAI_KEY |
| GET | `/api/recipes` | Recipe search | SPOONACULAR_KEY |
| GET | `/api/nutrition` | Nutrition lookup | SPOONACULAR_KEY |
| GET | `/api/edamam` | Detailed nutrition | EDAMAM_KEY |
| GET | `/api/books/search` | Book search | Free (Google) |
| POST | `/api/keys` | Set API keys at runtime | None |
| GET | `/api/keys` | Get configured keys status | None |
| GET | `/api/auth/config` | Get Supabase config | None |
| POST | `/api/auth/config` | Set Supabase config | None |
| GET | `/api/status` | Server health check | None |
| GET | `/` | Serve index.html | None |

---

## 🐛 Debugging

### Check If Backend Is Running

```bash
# Terminal
curl http://localhost:3000/api/status | jq

# Should return services status
```

### Check Logs

```bash
# Backend logs show:
# - Request timestamps
# - HTTP status codes
# - Service status

# Look for:
# ● (green dot) = Service is Active
# ○ (gray dot) = Service not configured

# Example:
# 14:23:42 200 POST /api/chat
# 14:23:45 401 POST /api/vision
```

### Common Issues & Fixes

**Issue: "Port 3000 already in use"**
```bash
# Use different port
PORT=3001 npm start

# To find what's using port 3000:
# Windows: netstat -ano | findstr :3000
# Mac/Linux: lsof -i :3000
```

**Issue: "API returns 401 Unauthorized"**
```
Check server/.env:
❌ Key is missing
❌ Key is wrong/expired
❌ Key was rotated but not updated

Fix: npm start (should show "Active" status)
```

**Issue: "Request timeout"**
```
Likely causes:
❌ API provider is down
❌ Network is slow
❌ Request is too large

Fix:
- Check API provider status page
- Test with curl to isolate issue
- Check network speed
```

**Issue: "CORS error on Android"**
```
Backend handles CORS automatically.

But if you see CORS error:
1. Restart backend: npm start
2. Update BASE_URL in ApiService.java
3. Rebuild APK
```

---

## 📈 Monitoring & Performance

### View Current Service Status

```bash
curl http://localhost:3000/api/status

# Response:
{
  "server": "Trainer Jerry API Proxy",
  "version": "1.1.1",
  "services": {
    "openai": true,
    "groq": true,
    "spoonacular": true,
    "edamam": true
  }
}
```

### Monitor Real-Time Logs

```bash
# Watch backend logs in real-time
npm start

# Or in production:
pm2 logs
```

### Check API Response Times

```bash
# Test chat endpoint
time curl -X POST http://localhost:3000/api/chat \
  -H "Content-Type: application/json" \
  -d '{"messages":[{"role":"user","content":"Hello"}]}'

# Look at timings
# Should typically be <2 seconds
```

---

## 🚀 Advanced Configuration

### Use Different Node Version

```bash
# Check current version
node --version

# Recommended: Node 16 or 18+
# Update Node:
# Windows: Download from nodejs.org
# Mac: brew install node@18
# Linux: apt-get install nodejs
```

### Run as Background Service (Linux/Mac)

```bash
# Install PM2 globally
npm install -g pm2

# Start backend with PM2
cd server
pm2 start server.js --name "trainer-jerry"

# View logs
pm2 logs trainer-jerry

# Restart on reboot
pm2 startup
pm2 save
```

### Scale to Multiple Workers

```bash
# For high traffic, use Node cluster module
# Edit server.js to fork multiple processes
# Current single-threaded is fine for most use cases
```

---

## 📚 File Structure

```
server/
├── server.js              # Main application (~800 lines)
│   ├── Environment setup
│   ├── Request utilities
│   ├── CORS handling
│   ├── Route handlers
│   │   ├── /api/chat (Groq)
│   │   ├── /api/vision (OpenAI)
│   │   ├── /api/recipes (Spoonacular)
│   │   ├── /api/nutrition (Spoonacular)
│   │   ├── /api/edamam (Edamam)
│   │   ├── /api/books/search (Google)
│   │   └── /api/auth/* (Supabase)
│   ├── HTTP server creation
│   └── Error handling
├── .env                   # Configuration (NEVER commit)
├── package.json           # Dependencies
└── public/
    └── index.html         # Static served if needed
```

---

## ✅ Verification Checklist

- [ ] Node.js installed (`node --version` shows 16+)
- [ ] npm installed (`npm --version` works)
- [ ] `server/.env` exists with all keys
- [ ] No keys are placeholder/dummy values
- [ ] `npm install` completed without errors
- [ ] `npm start` runs without crash
- [ ] `http://localhost:3000/api/status` returns 200
- [ ] All services show as "Active" (green ●)
- [ ] Android app can connect to backend
- [ ] Chat API returns AI response
- [ ] Vision API analyzes images
- [ ] Recipes search returns results

---

## 📞 Support

If backend won't start:
1. Check Node version: `node --version`
2. Check .env file exists and is not empty
3. Verify no syntax errors: `node -c server/server.js`
4. Try different port: `PORT=3001 npm start`

---

**Version:** 1.1.1  
**Last Updated:** April 2026  
**Status:** ✅ Production Ready
