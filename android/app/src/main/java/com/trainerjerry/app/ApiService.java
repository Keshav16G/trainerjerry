package com.trainerjerry.app;

import android.util.Log;
import okhttp3.*;
import java.io.IOException;

/**
 * Central API Service for backend communication
 * All API calls to Groq, OpenAI, Spoonacular, and Edamam
 * go through this service to maintain security (API keys stay on backend).
 */
public class ApiService {

    // Backend URL — use 10.0.2.2 for emulator, actual IP for real device
    private static final String BASE_URL = "http://192.168.1.2:3000";
    private static final String TAG = "ApiService";

    private static OkHttpClient client = new OkHttpClient();

    /**
     * POST /api/chat — AI Coach chat
     * Request: { "messages": [{"role":"user","content":"text"}], "model": "optional", "max_tokens": 800 }
     */
    public static void chat(String jsonBody, Callback callback) {
        try {
            Request request = new Request.Builder()
                    .url(BASE_URL + "/api/chat")
                    .post(RequestBody.create(
                            jsonBody,
                            MediaType.parse("application/json")
                    ))
                    .build();

            client.newCall(request).enqueue(callback);
            Log.d(TAG, "Chat request sent");
        } catch (Exception e) {
            Log.e(TAG, "Chat request failed: " + e.getMessage());
        }
    }

    /**
     * POST /api/vision — Food vision analysis
     * Request: { "image_base64": "...", "prompt": "optional", "mime_type": "image/jpeg" }
     */
    public static void vision(String jsonBody, Callback callback) {
        try {
            Request request = new Request.Builder()
                    .url(BASE_URL + "/api/vision")
                    .post(RequestBody.create(
                            jsonBody,
                            MediaType.parse("application/json")
                    ))
                    .build();

            client.newCall(request).enqueue(callback);
            Log.d(TAG, "Vision request sent");
        } catch (Exception e) {
            Log.e(TAG, "Vision request failed: " + e.getMessage());
        }
    }

    /**
     * GET /api/recipes — Recipe search
     * Query params: query=text, number=6, diet=vegetarian
     */
    public static void getRecipes(String query, int number, String diet, Callback callback) {
        try {
            String url = BASE_URL + "/api/recipes?query=" + encodeUrl(query) + "&number=" + number;
            if (diet != null && !diet.isEmpty()) {
                url += "&diet=" + encodeUrl(diet);
            }

            Request request = new Request.Builder()
                    .url(url)
                    .get()
                    .build();

            client.newCall(request).enqueue(callback);
            Log.d(TAG, "Recipe request sent: " + query);
        } catch (Exception e) {
            Log.e(TAG, "Recipe request failed: " + e.getMessage());
        }
    }

    /**
     * GET /api/nutrition — Nutrition lookup via Spoonacular
     * Query params: query=food_name
     */
    public static void getNutrition(String query, Callback callback) {
        try {
            String url = BASE_URL + "/api/nutrition?query=" + encodeUrl(query);

            Request request = new Request.Builder()
                    .url(url)
                    .get()
                    .build();

            client.newCall(request).enqueue(callback);
            Log.d(TAG, "Nutrition request sent: " + query);
        } catch (Exception e) {
            Log.e(TAG, "Nutrition request failed: " + e.getMessage());
        }
    }

    /**
     * GET /api/edamam — Detailed nutrition via Edamam
     * Query params: query=food_name
     */
    public static void getEdamam(String query, Callback callback) {
        try {
            String url = BASE_URL + "/api/edamam?query=" + encodeUrl(query);

            Request request = new Request.Builder()
                    .url(url)
                    .get()
                    .build();

            client.newCall(request).enqueue(callback);
            Log.d(TAG, "Edamam request sent: " + query);
        } catch (Exception e) {
            Log.e(TAG, "Edamam request failed: " + e.getMessage());
        }
    }

    /**
     * GET /api/books/search — Book search
     * Query params: q=search_term
     */
    public static void searchBooks(String q, Callback callback) {
        try {
            String url = BASE_URL + "/api/books/search?q=" + encodeUrl(q);

            Request request = new Request.Builder()
                    .url(url)
                    .get()
                    .build();

            client.newCall(request).enqueue(callback);
            Log.d(TAG, "Books search request sent: " + q);
        } catch (Exception e) {
            Log.e(TAG, "Books search request failed: " + e.getMessage());
        }
    }

    /**
     * GET /api/status — Server status check
     */
    public static void getStatus(Callback callback) {
        try {
            Request request = new Request.Builder()
                    .url(BASE_URL + "/api/status")
                    .get()
                    .build();

            client.newCall(request).enqueue(callback);
            Log.d(TAG, "Status request sent");
        } catch (Exception e) {
            Log.e(TAG, "Status request failed: " + e.getMessage());
        }
    }

    /**
     * Simple URL encoding helper
     */
    private static String encodeUrl(String text) {
        try {
            return java.net.URLEncoder.encode(text, "UTF-8");
        } catch (Exception e) {
            return text;
        }
    }

    /**
     * Change backend URL dynamically (useful for switching from emulator to real device)
     * For emulator: 10.0.2.2:3000
     * For real phone: 192.168.X.X:3000
     */
    public static void setBackendUrl(String url) {
        Log.d(TAG, "Backend URL changed to: " + url);
        // Note: This is for reference. To make dynamic, create a config class.
    }
}
