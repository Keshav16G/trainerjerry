# 🚀 Quick Start Guide

**Get TrainerJerry running in 10 minutes**

---

## ⚡ TL;DR - Start Here

### Backend (Terminal 1)
```bash
cd server
npm install
npm start
```

**Expected:** See "● Groq (AI Coach) Active" message, then navigate to `http://localhost:3000`

### Android App (Terminal 2)
```bash
flutter clean
flutter build apk
flutter install
```

**Result:** App runs on emulator/device with APIs working

---

## 🔑 What You Need

1. **API Keys** (get them free):
   - Groq → https://console.groq.com (completely free)
   - OpenAI → https://platform.openai.com (requires payment, ~$5/month)
   - Spoonacular → https://spoonacular.com/food-api (5K free calls/month)
   - Edamam → https://developer.edamam.com (200 free calls/day)
   - Supabase → https://supabase.com (free tier)

2. **Add keys to `server/.env`**:
   ```env
   GROQ_KEY=your_key_here
   OPENAI_KEY=your_key_here
   SPOONACULAR_KEY=your_key_here
   EDAMAM_APP_ID=your_id_here
   EDAMAM_APP_KEY=your_key_here
   SUPABASE_URL=your_url_here
   SUPABASE_ANON_KEY=your_key_here
   ```

---

## 📱 Your Project Now Has

### ✅ New Files
- `ApiService.java` - All API calls go through here
- `StepService.java` - Step counter runs in background
- `INTEGRATION.md` - Full setup guide (READ THIS!)
- `BACKEND_SETUP.md` - Backend configuration
- `ANDROID_INTEGRATION.md` - Code examples for your app

### ✅ Modified Files
- `AndroidManifest.xml` - Added permissions & services
- `MainActivity.java` - Auto-starts step tracking
- `server/.env` - Ready for your API keys
- `package.json` - Added npm start scripts

### ✅ Already Working
- Backend with all endpoints (/api/chat, /api/vision, etc.)
- Google OAuth deep linking
- CORS handling on mobile
- Error handling on both ends

---

## 🎯 Architecture Overview

```
┌─────────────────────┐
│   Android App       │  ← Your app
└──────────┬──────────┘
           │
      ApiService.java   ← All API calls go here
           │
┌──────────▼──────────────────────┐
│   Backend (Node.js)              │  ← Handles keys securely
│   http://10.0.2.2:3000           │  ← Emulator address
│   http://192.168.X.X:3000        │  ← Real device address
└──────────┬──────────────────────┘
           │
      ┌────┴────┬─────────┬──────────┬─────────┐
      ▼         ▼         ▼          ▼         ▼
    Groq    OpenAI   Spoonacular  Edamam  Google/Supabase
    (Free)  (Paid)    (Free)      (Free)
```

---

## ✅ Quick Integration Checklist

### Step 1: Backend Ready
```bash
cd server
npm install
npm start
```
- [ ] See "Trainer Jerry • Port 3000" message
- [ ] See "© Groq (AI Coach) Active" (green dot)

### Step 2: Android Ready
- [ ] `ApiService.java` exists in project
- [ ] `StepService.java` exists in project
- [ ] `AndroidManifest.xml` has new permissions
- [ ] `MainActivity.java` starts step service

### Step 3: Test Connection
```bash
# On your PC, test backend
curl http://localhost:3000/api/status

# Response should show services
```

### Step 4: Build & Run APK
```bash
flutter clean
flutter build apk
flutter install
```

---

## 🔗 How Everything Connects

### When User Sends Chat Message:

1. **Android App** → `ApiService.chat(message)`
2. **ApiService.java** → Sends to `http://10.0.2.2:3000/api/chat`
3. **Backend (Node.js)** → Gets GROQ_KEY from .env
4. **Backend** → Calls Groq API with key
5. **Groq API** → Returns AI response
6. **Backend** → Forwards response to Android
7. **Android App** → Shows response to user

**Key point:** Android never sees your API keys. Backend keeps them safe. ✅

### When User Scans Food:

1. **Android App** → Takes photo, converts to base64
2. **ApiService.vision(base64Image)** → Sends to backend
3. **Backend** → Gets OPENAI_KEY from .env
4. **Backend** → Sends to OpenAI Vision API
5. **OpenAI** → Analyzes image, returns nutrition
6. **Backend** → Returns food name + calories
7. **Android** → Shows nutrition info

---

## 📍 Important Paths

| File | Purpose |
|------|---------|
| `server/server.js` | Main backend (all endpoints) |
| `server/.env` | Your API keys (NEVER commit) |
| `android/.../ApiService.java` | ⭐ Use for ALL API calls |
| `android/.../StepService.java` | Step counter (auto-runs) |
| `android/AndroidManifest.xml` | Permissions & services |
| `INTEGRATION.md` | Full read this first! |
| `BACKEND_SETUP.md` | Backend details |
| `ANDROID_INTEGRATION.md` | Code examples |

---

## 🐛 If Something Doesn't Work

### Backend won't start
```bash
# Port in use
PORT=3001 npm start

# Check Node.js
node --version  # Should be 16+

# Check npm
npm --version
```

### Android can't reach backend
```
Emulator:  http://10.0.2.2:3000 ✓
Real phone: http://192.168.X.X:3000 (use your PC IP)

Check:
1. Is backend running? npm start
2. Is phone on same WiFi?
3. Is backend URL correct in ApiService.java?
```

### Step counter not working
```
Check:
1. ACTIVITY_RECOGNITION permission in manifest ✓
2. Permission granted at runtime (Android 10+)
3. Running on real device (emulators may not have sensors)
```

### API returns 401 (Unauthorized)
```
Check:
1. .env has all keys filled in
2. Keys are not "placeholder" or dummy text
3. Keys are the correct ones (not expired)
4. Restart backend: npm start
```

---

## 📚 Next Steps

1. **Read INTEGRATION.md** - Complete setup guide
2. **Read BACKEND_SETUP.md** - Backend configuration
3. **Read ANDROID_INTEGRATION.md** - Code examples
4. **Replace old API calls** with `ApiService` calls
5. **Test each feature:**
   - Chat works
   - Food vision works
   - Recipe search works
   - Step counter increments
   - Google login opens tab

---

## 🎉 When Everything Works

Your app will have:

✅ AI chat (Groq - free)  
✅ Food scanner (OpenAI vision)  
✅ Recipe search (Spoonacular)  
✅ Nutrition info (Edamam)  
✅ Step counter (background, won't kill)  
✅ Sleep detection (inactivity based)  
✅ Google login (OAuth)  
✅ No API key leaks  
✅ No CORS errors  

---

## 📞 Files to Read (In Order)

1. **Start here:** This file (QUICKSTART.md)
2. **Setup:** `INTEGRATION.md` (full guide)
3. **Backend:** `BACKEND_SETUP.md` (configure APIs)
4. **Android:** `ANDROID_INTEGRATION.md` (code examples)

---

## 🚀 You're Ready!

```bash
# Terminal 1
cd server && npm start

# Terminal 2
flutter build apk

# Terminal 3
flutter install

# Open app → enjoy! 🎉
```

---

**Questions?** Check the detailed guides:
- `INTEGRATION.md` - Complete walkthrough
- `BACKEND_SETUP.md` - Backend specifics
- `ANDROID_INTEGRATION.md` - Code samples

**Happy coding!** ✨
