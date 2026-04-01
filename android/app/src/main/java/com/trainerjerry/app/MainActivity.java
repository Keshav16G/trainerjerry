package com.trainerjerry.app;

import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import android.util.Log;

public class MainActivity extends BridgeActivity {
    private static final String TAG = "MainActivity";

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Log.d(TAG, "MainActivity created");

        // Start the step counter foreground service
        startStepCounterService();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleIntent(intent);
    }

    /**
     * Start the step counter service on app launch
     */
    private void startStepCounterService() {
        try {
            Intent stepServiceIntent = new Intent(this, StepService.class);
            
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                // Android 8+ requires startForegroundService
                startForegroundService(stepServiceIntent);
                Log.d(TAG, "Step service started (foreground)");
            } else {
                startService(stepServiceIntent);
                Log.d(TAG, "Step service started (background)");
            }
        } catch (Exception e) {
            Log.e(TAG, "Failed to start step service: " + e.getMessage());
        }
    }

    /**
     * Handle deep links and intents (for OAuth redirects)
     */
    private void handleIntent(Intent intent) {
        String action = intent.getAction();
        Uri data = intent.getData();
        if (Intent.ACTION_VIEW.equals(action) && data != null) {
            Log.d(TAG, "Deep link received: " + data.toString());
            // This sends the deep link data to Capacitor's App plugin
            // so your JavaScript code can hear the 'appUrlOpen' event.
        }
    }
}
