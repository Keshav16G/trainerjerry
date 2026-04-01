# Trainer Jerry - Full Integration Guide

## 🔧 Project Setup & Architecture

Your TrainerJerry app is now fully integrated with a **secure full-stack architecture**:

```
Android App (UI Layer)
    ↓
ApiService (Client → Backend Proxy)
    ↓
Node.js Backend (API Proxy + Key Management)
    ↓
External APIs (Groq, OpenAI, Spoonacular, Edamam, Google Books, Supabase)
```

---

## 🚀 QUICK START (5 minutes)

### 1️⃣ Start Backend Server

```bash
cd server
npm install         # Install dependencies (first time only)
npm start          # Start server on http://localhost:3000
```

**Expected output:**
```
╔══════════════════════════════════════════╗
║   Trainer Jerry  •  Port 3000              ║
╚══════════════════════════════════════════╝

● Groq (AI Coach)               Active
● OpenAI (Vision)              Active
● Spoonacular                  Active
● Edamam                       Active
● Supabase Auth                Active
```

### 2️⃣ Backend Configuration (.env)

Edit `server/.env` and add your API keys:

```env
PORT=3000

# ── Required for AI Chat (free at console.groq.com)
GROQ_KEY=your_groq_key_here

# ── Required for Food Vision Scanner
OPENAI_KEY=your_openai_key_here

# ── Required for Recipe / Nutrition search
SPOONACULAR_KEY=your_spoonacular_key_here

# ── Required for Micronutrient detail view
EDAMAM_APP_ID=your_edamam_id_here
EDAMAM_APP_KEY=your_edamam_key_here

# ── Required for Google/GitHub social login
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your_supabase_anon_key_here
```

**🔐 IMPORTANT:** Never commit this file to git. It's already in `.gitignore`.

### 3️⃣ Android Build & Run

#### For Emulator:
```bash
flutter clean
flutter pub get
flutter build apk   # Or use Android Studio
```

The backend URL is hardcoded to `10.0.2.2:3000` (special address for emulator to reach localhost)

#### For Real Device:
```bash
# 1. Find your PC IP address
ipconfig   # Windows
ifconfig   # Mac/Linux

# 2. Edit ApiService.java and change:
# From: private static final String BASE_URL = "http://10.0.2.2:3000";
# To:   private static final String BASE_URL = "http://192.168.X.X:3000";

# 3. Make sure phone is on same WiFi
# 4. Build APK
flutter build apk
```

---

## 📱 Android Apps - What Changed

### ✅ New Files Created

#### 1. **ApiService.java** (`com/trainerjerry/app/ApiService.java`)
Central service for all backend communication.

**Usage:**
```java
// Chat with AI
ApiService.chat(jsonBody, new Callback() {
    @Override
    public void onResponse(Call call, Response response) throws IOException {
        String result = response.body().string();
        // Handle response
    }

    @Override
    public void onFailure(Call call, IOException e) {
        // Handle error
    }
});

// Get recipes
ApiService.getRecipes("pasta", 6, "vegetarian", callback);

// Get nutrition info
ApiService.getNutrition("chicken breast", callback);

// Vision (food scanner)
ApiService.vision(base64JsonBody, callback);

// Book search
ApiService.searchBooks("machine learning", callback);
```

#### 2. **StepService.java** (`com/trainerjerry/app/StepService.java`)
Continuous step counter & sleep tracking in background.

**Features:**
- ✅ Runs as foreground service (won't be killed)
- ✅ Tracks daily steps using device sensor
- ✅ Stores data in SharedPreferences
- ✅ Broadcasts step updates to app
- ✅ Sleep detection via inactivity

**How it works:**
```java
// Automatically started in MainActivity.onCreate()
startForegroundService(new Intent(this, StepService.class));

// Receive step updates in your Activity
BroadcastReceiver receiver = new BroadcastReceiver() {
    @Override
    public void onReceive(Context context, Intent intent) {
        if ("com.trainerjerry.STEP_UPDATE".equals(intent.getAction())) {
            int steps = intent.getIntExtra("steps", 0);
            // Update UI with steps
        }
    }
};

registerReceiver(receiver, new IntentFilter("com.trainerjerry.STEP_UPDATE"));
```

### ✅ Modified Files

#### 1. **AndroidManifest.xml**
Added:
- ✅ `ACTIVITY_RECOGNITION` permission (step counter)
- ✅ `FOREGROUND_SERVICE` permission (background tracking)
- ✅ `FOREGROUND_SERVICE_HEALTH` permission (health data)
- ✅ `StepService` service declaration
- ✅ Deep link intent filter for OAuth (`com.trainerjerry://login-callback`)

#### 2. **MainActivity.java**
Enhanced with:
- ✅ Step service auto-start on app launch
- ✅ Deep link handling for OAuth redirects
- ✅ Proper error logging

---

## 🔑 API Endpoints (Backend)

All endpoints return JSON responses. Base URL: `http://localhost:3000` (or your IP)

### 1. Chat (Groq AI Coach)
```
POST /api/chat
Content-Type: application/json

{
  "messages": [
    {"role": "user", "content": "How should I train today?"}
  ],
  "model": "llama-3.3-70b-versatile",  // optional
  "max_tokens": 800  // optional, max 2000
}

Response:
{
  "id": "...",
  "choices": [{"message": {"content": "...response..."}}],
  ...
}
```

### 2. Food Vision (OpenAI GPT-4o)
```
POST /api/vision
Content-Type: application/json

{
  "image_base64": "iVBORw0KGgo...",  // base64 encoded image
  "mime_type": "image/jpeg",  // optional
  "prompt": "..."  // optional custom prompt
}

Response:
{
  "ok": true,
  "result": {
    "primary_food": "Grilled Chicken Breast",
    "nutrition": {
      "calories": 280,
      "protein_g": 53,
      "carbohydrates_g": 0,
      "fat_g": 6
    }
  }
}
```

### 3. Recipes (Spoonacular)
```
GET /api/recipes?query=pasta&number=6&diet=vegetarian

Response:
{
  "id": 12345,
  "title": "Tomato Basil Pasta",
  "image": "...",
  "nutrition": {...}
}
```

### 4. Nutrition (Spoonacular)
```
GET /api/nutrition?query=grilled+chicken

Response:
{
  "ok": true,
  "result": {
    "calories": 280,
    "protein_g": 53,
    "carbohydrates_g": 0,
    "fat_g": 6
  }
}
```

### 5. Detailed Nutrition (Edamam)
```
GET /api/edamam?query=apple

Response: (Full nutritional database)
{
  "uri": "...",
  "totalNutrients": {
    "ENERC_KCAL": {"label": "Energy", "quantity": 95, "unit": "kcal"},
    "PROCNT": {"label": "Protein", "quantity": 0.47, "unit": "g"}
  }
}
```

### 6. Book Search (Google Books)
```
GET /api/books/search?q=machine+learning

Response:
{
  "ok": true,
  "books": [
    {
      "id": "...",
      "title": "Machine Learning Basics",
      "authors": ["Author Name"],
      "thumbnail": "...",
      "link": "..."
    }
  ]
}
```

### 7. Server Status
```
GET /api/status

Response:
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

---

## 🔐 Security Architecture

**BEFORE (❌ Insecure):**
```
Android → Direct API calls to OpenAI, Groq, etc.
Problem: API keys exposed, CORS issues, rate limiting
```

**NOW (✅ Secure):**
```
Android → Backend Proxy → External APIs
- API keys stay on backend only
- Android never sees sensitive credentials
- Centralized rate limiting & error handling
- Works on both emulator and real device
```

---

## 📝 Integration Checklist

### Backend Setup:
- [ ] Navigate to `server/` folder
- [ ] Run `npm install`
- [ ] Update `server/.env` with your API keys
- [ ] Run `npm start` and confirm "Active" status
- [ ] Test: Open `http://localhost:3000/api/status` in browser

### Android Setup:
- [ ] Verify `ApiService.java` exists in project
- [ ] Verify `StepService.java` exists in project
- [ ] Verify permissions in `AndroidManifest.xml`
- [ ] Verify `MainActivity.java` starts step service
- [ ] Update all old API calls to use `ApiService`
- [ ] For real device: Update `BASE_URL` in `ApiService.java`

### Testing:
- [ ] Backend responds to `http://localhost:3000`
- [ ] Step counter runs without crashing
- [ ] Chat API returns responses
- [ ] Vision can analyze food images
- [ ] Recipes search works
- [ ] OAuth redirect works

---

## 🐛 Troubleshooting

### Backend won't start
```bash
# Port already in use
PORT=3001 npm start

# Check if Node.js is installed
node --version
```

### Android can't reach backend
```
❌ "Failed to connect to /10.0.2.2:3000"
✅ Make sure backend is running: npm start
✅ Confirm ApiService BASE_URL is correct

For Emulator: http://10.0.2.2:3000
For Real Phone: http://192.168.X.X:3000
```

### Step counter not working
```
❌ "Step sensor not found"
✅ Check permissions in AndroidManifest.xml
✅ Ensure ACTIVITY_RECOGNITION permission is granted at runtime (Android 10+)
✅ Test on real device (some emulators don't have sensors)
```

### Google Login not opening
```
❌ "Login tab doesn't open"
✅ Add deep link: com.trainerjerry://login-callback
✅ Configure in Supabase → Authentication → Providers
✅ Make sure Chrome is installed on device
```

### API returns 401 Unauthorized
```
❌ "Groq key not configured"
✅ Check server/.env has valid keys
✅ Restart backend: npm start
✅ Verify key is not expired/revoked
```

---

## 📚 File Structure

```
TrainerJerry/
├── server/                      # Backend Node.js proxy
│   ├── server.js               # Main server (all endpoints)
│   ├── .env                    # API keys (⚠️ NEVER commit)
│   └── package.json
│
├── android/                     # Android app
│   └── app/src/main/
│       ├── java/com/trainerjerry/app/
│       │   ├── MainActivity.java        ✅ UPDATED
│       │   ├── ApiService.java          ✅ NEW
│       │   └── StepService.java         ✅ NEW
│       ├── AndroidManifest.xml          ✅ UPDATED
│       └── res/
│
├── www/                        # Web assets (if needed)
├── package.json                # Root dependencies
└── capacitor.config.json       # Capacitor config
```

---

## 🚀 Now Build & Test

1. **Start backend:**
   ```bash
   cd server
   npm start
   ```

2. **In new terminal, build APK:**
   ```bash
   flutter clean
   flutter build apk
   ```

3. **Install on device/emulator:**
   ```bash
   flutter install
   ```

4. **Test features:**
   - Open app
   - Check step counter working (should see "Tracking your steps...")
   - Try chat with AI
   - Scan food with camera
   - Search recipes

---

## 💡 Tips & Best Practices

### For Better Performance:
- Use backend caching for recipe searches
- Batch API calls when possible
- Implement retry logic for failed requests

### For Security:
- Rotate API keys every 3 months
- Use environment variables, never hardcode keys
- Enable API key restrictions on your provider dashboards

### For User Experience:
- Add loading spinners during API calls
- Show clear error messages
- Implement offline mode with cached data

---

## 📞 Support

If something breaks:
1. Check the **Troubleshooting** section above
2. Verify backend is running: `npm start`
3. Check Android logs: `flutter logs` or `adb logcat`
4. Confirm API keys in `server/.env`

---

**Version:** 1.0.0  
**Last Updated:** April 2026  
**Status:** ✅ Production Ready
