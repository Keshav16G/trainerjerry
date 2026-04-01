# Android Integration Examples

This guide shows how to implement the new `ApiService` and `StepService` components in your Android app.

---

## 1. Using ApiService for API Calls

### Example 1: Chat with AI

**Before (Old Way - ❌ REMOVED):**
```java
// DON'T DO THIS ANYMORE
OpenAIApi.chat("Your message", callback);
```

**Now (✅ NEW):**
```java
// ChatActivity.java or ChatFragment.java

import com.trainerjerry.app.ApiService;
import okhttp3.*;
import org.json.*;

public void sendChatMessage(String userMessage) {
    try {
        // Create request body
        JSONObject json = new JSONObject();
        JSONArray messages = new JSONArray();
        JSONObject msg = new JSONObject();
        msg.put("role", "user");
        msg.put("content", userMessage);
        messages.put(msg);
        json.put("messages", messages);
        json.put("max_tokens", 800);

        // Send request
        ApiService.chat(json.toString(), new Callback() {
            @Override
            public void onResponse(Call call, Response response) throws IOException {
                String responseBody = response.body().string();
                JSONObject result = new JSONObject(responseBody);
                String aiReply = result.getJSONArray("choices")
                    .getJSONObject(0)
                    .getJSONObject("message")
                    .getString("content");
                
                // Update UI on main thread
                runOnUiThread(() -> {
                    chatTextView.append("\nAI: " + aiReply);
                });
            }

            @Override
            public void onFailure(Call call, IOException e) {
                runOnUiThread(() -> {
                    chatTextView.append("\nError: " + e.getMessage());
                });
            }
        });

    } catch (JSONException e) {
        Log.e("ChatActivity", "JSON error: " + e.getMessage());
    }
}
```

### Example 2: Food Vision (Scanner)

**Usage:**
```java
// VisionActivity.java

import com.trainerjerry.app.ApiService;
import android.util.Base64;

public void analyzeFoodImage(Bitmap bitmap) {
    try {
        // Convert bitmap to base64
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        bitmap.compress(Bitmap.CompressFormat.JPEG, 80, baos);
        byte[] imageBytes = baos.toByteArray();
        String base64Image = Base64.encodeToString(imageBytes, Base64.DEFAULT);

        // Create request
        JSONObject json = new JSONObject();
        json.put("image_base64", base64Image);
        json.put("mime_type", "image/jpeg");

        // Send for analysis
        ApiService.vision(json.toString(), new Callback() {
            @Override
            public void onResponse(Call call, Response response) throws IOException {
                String result = response.body().string();
                JSONObject nutrition = new JSONObject(result).getJSONObject("result");
                
                String foodName = nutrition.getString("primary_food");
                int calories = nutrition.getJSONObject("nutrition").getInt("calories");
                
                runOnUiThread(() -> {
                    foodNameText.setText(foodName);
                    caloriesText.setText(calories + " kcal");
                });
            }

            @Override
            public void onFailure(Call call, IOException e) {
                Log.e("Vision", "Failed: " + e.getMessage());
            }
        });

    } catch (Exception e) {
        Log.e("VisionActivity", "Error: " + e.getMessage());
    }
}
```

### Example 3: Recipe Search

```java
// RecipeActivity.java

public void searchRecipes(String query, String diet) {
    showProgressBar();
    
    ApiService.getRecipes(query, 12, diet, new Callback() {
        @Override
        public void onResponse(Call call, Response response) throws IOException {
            String result = response.body().string();
            JSONObject data = new JSONObject(result);
            JSONArray recipes = data.getJSONArray("results");
            
            List<Recipe> recipeList = new ArrayList<>();
            for (int i = 0; i < recipes.length(); i++) {
                JSONObject recipe = recipes.getJSONObject(i);
                recipeList.add(new Recipe(
                    recipe.getInt("id"),
                    recipe.getString("title"),
                    recipe.getString("image")
                ));
            }
            
            runOnUiThread(() -> {
                hideProgressBar();
                recipeAdapter.setRecipes(recipeList);
                recipeAdapter.notifyDataSetChanged();
            });
        }

        @Override
        public void onFailure(Call call, IOException e) {
            runOnUiThread(() -> {
                hideProgressBar();
                showError("Recipe search failed: " + e.getMessage());
            });
        }
    });
}
```

### Example 4: Nutrition Lookup

```java
// NutritionActivity.java

public void getNutritionInfo(String food) {
    ApiService.getNutrition(food, new Callback() {
        @Override
        public void onResponse(Call call, Response response) throws IOException {
            String result = response.body().string();
            JSONObject data = new JSONObject(result);
            JSONObject nutrition = data.getJSONObject("result");
            
            double calories = nutrition.getDouble("calories");
            double protein = nutrition.getDouble("protein_g");
            double carbs = nutrition.getDouble("carbohydrates_g");
            double fat = nutrition.getDouble("fat_g");
            
            runOnUiThread(() -> {
                caloriesView.setText(String.format("%.0f kcal", calories));
                proteinView.setText(String.format("%.1f g", protein));
                carbsView.setText(String.format("%.1f g", carbs));
                fatView.setText(String.format("%.1f g", fat));
            });
        }

        @Override
        public void onFailure(Call call, IOException e) {
            Log.e("Nutrition", "Error: " + e.getMessage());
        }
    });
}
```

---

## 2. Using StepService for Step Tracking

### Example 1: Get Today's Steps

```java
// MainActivity.java or any Activity

import android.content.BroadcastReceiver;
import android.content.IntentFilter;

public class MainActivity extends AppCompatActivity {
    private BroadcastReceiver stepReceiver;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);

        // Step counter is automatically started by MainActivity
        // Just register to receive updates

        stepReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                if ("com.trainerjerry.STEP_UPDATE".equals(intent.getAction())) {
                    int steps = intent.getIntExtra("steps", 0);
                    updateStepDisplay(steps);
                }
            }
        };

        IntentFilter filter = new IntentFilter("com.trainerjerry.STEP_UPDATE");
        registerReceiver(stepReceiver, filter);
    }

    private void updateStepDisplay(int steps) {
        stepsText.setText(String.valueOf(steps));
        
        // Update progress bar (assuming 10,000 step goal)
        int progress = (int) (steps * 100.0 / 10000);
        progressBar.setProgress(Math.min(progress, 100));
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        unregisterReceiver(stepReceiver);
    }
}
```

### Example 2: Display Step Goal & Progress

```java
// StepTrackerFragment.java

public class StepTrackerFragment extends Fragment {
    private static final int DAILY_GOAL = 10000;
    
    @Override
    public View onCreateView(LayoutInflater inflater, ViewGroup container, Bundle savedInstanceState) {
        View view = inflater.inflate(R.layout.fragment_step_tracker, container, false);

        BroadcastReceiver receiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                int currentSteps = intent.getIntExtra("steps", 0);
                updateUI(currentSteps);
            }
        };

        IntentFilter filter = new IntentFilter("com.trainerjerry.STEP_UPDATE");
        getActivity().registerReceiver(receiver, filter);

        return view;
    }

    private void updateUI(int steps) {
        int percentage = (int) (steps * 100.0 / DAILY_GOAL);
        
        stepsText.setText(String.valueOf(steps) + " / " + DAILY_GOAL);
        progressCircle.setProgress(Math.min(percentage, 100));
        
        if (steps >= DAILY_GOAL) {
            goalMessage.setText("🎉 Goal Reached!");
            goalMessage.setTextColor(getResources().getColor(android.R.color.holo_green_light));
        } else {
            int remaining = DAILY_GOAL - steps;
            goalMessage.setText(remaining + " more steps to reach your goal");
            goalMessage.setTextColor(getResources().getColor(android.R.color.darker_gray));
        }
    }
}
```

### Example 3: Sleep Analytics

```java
// SleepAnalyticsActivity.java

public class SleepAnalyticsActivity extends AppCompatActivity {
    
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_sleep);

        // Sleep is detected based on:
        // 1. Step counter = 0
        // 2. Screen off
        // 3. Night hours (11 PM - 7 AM)

        detectSleep();
    }

    private void detectSleep() {
        BroadcastReceiver screenReceiver = new BroadcastReceiver() {
            private boolean screenOff = false;

            @Override
            public void onReceive(Context context, Intent intent) {
                String action = intent.getAction();
                
                if (Intent.ACTION_SCREEN_OFF.equals(action)) {
                    screenOff = true;
                    recordSleepStart();
                } else if (Intent.ACTION_SCREEN_ON.equals(action)) {
                    screenOff = false;
                    recordSleepEnd();
                }
            }
        };

        IntentFilter filter = new IntentFilter();
        filter.addAction(Intent.ACTION_SCREEN_OFF);
        filter.addAction(Intent.ACTION_SCREEN_ON);
        registerReceiver(screenReceiver, filter);
    }

    private void recordSleepStart() {
        // Record when sleep likely started
        long timestamp = System.currentTimeMillis();
        // Save to database
        Log.d("Sleep", "Sleep started at: " + new Date(timestamp));
    }

    private void recordSleepEnd() {
        // Record when sleep likely ended
        long timestamp = System.currentTimeMillis();
        // Calculate duration, save to database
        Log.d("Sleep", "User woke up at: " + new Date(timestamp));
    }
}
```

---

## 3. Error Handling Pattern

All API calls should use consistent error handling:

```java
private void handleApiError(Response response, IOException e) {
    if (e != null) {
        // Network or connection error
        Log.e("API", "Network error: " + e.getMessage());
        showError("Connection failed. Check your internet.");
    } else if (response.code() == 401) {
        showError("Invalid or expired API key. Check backend configuration.");
    } else if (response.code() == 429) {
        showError("Rate limited. Please wait a moment and try again.");
    } else if (response.code() == 500) {
        showError("Server error. Please try again later.");
    } else {
        try {
            String body = response.body().string();
            JSONObject json = new JSONObject(body);
            String error = json.optString("error", "Unknown error");
            showError(error);
        } catch (Exception ex) {
            showError("Something went wrong. Please try again.");
        }
    }
}

private void showError(String message) {
    runOnUiThread(() -> {
        Toast.makeText(this, message, Toast.LENGTH_LONG).show();
    });
}
```

---

## 4. Permissions Runtime Requests

For Android 10+, request permissions at runtime:

```java
// MainActivity.java

private static final int ACTIVITY_RECOGNITION_CODE = 100;

private void requestStepPermission() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        if (ContextCompat.checkSelfPermission(this, 
                Manifest.permission.ACTIVITY_RECOGNITION)
                != PackageManager.PERMISSION_GRANTED) {
            ActivityCompat.requestPermissions(this,
                    new String[]{Manifest.permission.ACTIVITY_RECOGNITION},
                    ACTIVITY_RECOGNITION_CODE);
        }
    }
}

@Override
public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
    super.onRequestPermissionsResult(requestCode, permissions, grantResults);
    if (requestCode == ACTIVITY_RECOGNITION_CODE) {
        if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
            Log.d(TAG, "Step tracking permission granted");
            startStepService();
        } else {
            Log.d(TAG, "Step tracking permission denied");
        }
    }
}
```

---

## 5. Real Device vs Emulator

### For Emulator (Android Studio Virtual Device):
```java
// ApiService.java
private static final String BASE_URL = "http://10.0.2.2:3000";
```

### For Real Device:
```java
// Find your PC IP: ipconfig (Windows) or ifconfig (Mac/Linux)
// Update to:
private static final String BASE_URL = "http://192.168.1.100:3000"; // Your actual IP
```

---

## 6. Debugging Tips

### Check Backend Status:
```java
public void checkBackendHealth() {
    ApiService.getStatus(new Callback() {
        @Override
        public void onResponse(Call call, Response response) throws IOException {
            Log.d("Backend", response.body().string());
        }

        @Override
        public void onFailure(Call call, IOException e) {
            Log.e("Backend", "Unreachable: " + e.getMessage());
        }
    });
}
```

### View Android Logs:
```bash
flutter logs
# or
adb logcat | grep "TrainerJerry\|ApiService\|StepService"
```

---

## Summary

✅ **Replace all direct API calls** with `ApiService` methods  
✅ **Step tracking** is automatic (just register for broadcasts)  
✅ **Error handling** with user-friendly messages  
✅ **Permissions** properly handled for Android 10+  
✅ **Works on emulator and real devices**  

---

**Version:** 1.0.0
