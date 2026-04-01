package com.trainerjerry.app;

import android.app.*;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.hardware.*;
import android.os.Build;
import android.os.IBinder;
import android.util.Log;

import androidx.core.app.NotificationCompat;

/**
 * Foreground Service for continuous step counter tracking
 * Runs in background and tracks daily steps using device sensors
 * 
 * Required permissions:
 * - android.permission.ACTIVITY_RECOGNITION
 * - android.permission.FOREGROUND_SERVICE
 */
public class StepService extends Service implements SensorEventListener {

    private static final String TAG = "StepService";
    private static final String CHANNEL_ID = "trainer_jerry_step_tracking";
    private static final int NOTIFICATION_ID = 1;
    private static final String PREFS_NAME = "StepCounter";
    private static final String KEY_INITIAL_STEPS = "initial_steps";
    private static final String KEY_LAST_DATE = "last_date";

    private SensorManager sensorManager;
    private Sensor stepSensor;
    private float initialSteps = -1;
    private SharedPreferences prefs;

    @Override
    public void onCreate() {
        super.onCreate();
        Log.d(TAG, "StepService created");

        prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        initializeSensor();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        Log.d(TAG, "StepService started");

        // Create notification channel (required for Android 8+)
        createNotificationChannel();

        // Start as foreground service with notification
        startForeground(NOTIFICATION_ID, createNotification());

        // Register sensor listener
        if (stepSensor != null) {
            sensorManager.registerListener(this, stepSensor, SensorManager.SENSOR_DELAY_NORMAL);
            Log.d(TAG, "Step sensor listener registered");
        } else {
            Log.w(TAG, "Step sensor not available on this device");
        }

        // Service will continue running even if app is closed
        return START_STICKY;
    }

    @Override
    public void onSensorChanged(SensorEvent event) {
        if (event.sensor.getType() == Sensor.TYPE_STEP_COUNTER) {
            float totalSteps = event.values[0];

            // Initialize on first reading
            if (initialSteps == -1) {
                initialSteps = totalSteps;
                prefs.edit().putFloat(KEY_INITIAL_STEPS, initialSteps).apply();
                Log.d(TAG, "Initial steps recorded: " + initialSteps);
            }

            // Calculate today's step count
            float todaySteps = totalSteps - initialSteps;

            // Log periodically (every 10 steps)
            if ((int) todaySteps % 10 == 0) {
                Log.d(TAG, "Today's steps: " + (int) todaySteps);
            }

            // Store periodically to local database/SharedPreferences
            // This would be integrated with your app's database
            saveStepData((int) todaySteps, totalSteps);

            // Update UI (broadcast to your app)
            broadcastStepUpdate((int) todaySteps);
        }
    }

    @Override
    public void onAccuracyChanged(Sensor sensor, int accuracy) {
        Log.d(TAG, "Sensor accuracy changed: " + accuracy);
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public void onDestroy() {
        super.onDestroy();
        Log.d(TAG, "StepService destroyed");

        // Unregister sensor listener
        if (sensorManager != null && stepSensor != null) {
            sensorManager.unregisterListener(this);
        }
    }

    /**
     * Initialize step counter sensor
     */
    private void initializeSensor() {
        sensorManager = (SensorManager) getSystemService(Context.SENSOR_SERVICE);
        if (sensorManager != null) {
            stepSensor = sensorManager.getDefaultSensor(Sensor.TYPE_STEP_COUNTER);
            if (stepSensor != null) {
                Log.d(TAG, "Step counter sensor found: " + stepSensor.getName());
            } else {
                Log.w(TAG, "Step counter sensor not available");
            }
        }
    }

    /**
     * Create notification for foreground service
     */
    private Notification createNotification() {
        String contentText = "Tracking your steps...";

        return new NotificationCompat.Builder(this, CHANNEL_ID)
                .setContentTitle("Trainer Jerry")
                .setContentText(contentText)
                .setSmallIcon(android.R.drawable.ic_dialog_info)
                .setOngoing(true)
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .build();
    }

    /**
     * Create notification channel (required for Android 8+)
     */
    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID,
                    "Step Counter",
                    NotificationManager.IMPORTANCE_LOW
            );
            channel.setDescription("Trainer Jerry step tracking service");

            NotificationManager manager = getSystemService(NotificationManager.class);
            if (manager != null) {
                manager.createNotificationChannel(channel);
            }
        }
    }

    /**
     * Save step data (integrate with your app's database)
     */
    private void saveStepData(int todaySteps, float totalSteps) {
        String today = getCurrentDate();
        String lastDate = prefs.getString(KEY_LAST_DATE, "");

        // Reset if it's a new day
        if (!today.equals(lastDate)) {
            prefs.edit()
                    .putString(KEY_LAST_DATE, today)
                    .putInt("steps_" + today, 0)
                    .apply();
            Log.d(TAG, "New day detected, resetting counter");
        }

        // Update today's count
        prefs.edit().putInt("steps_" + today, todaySteps).apply();
    }

    /**
     * Broadcast step update to your app
     */
    private void broadcastStepUpdate(int steps) {
        Intent intent = new Intent("com.trainerjerry.STEP_UPDATE");
        intent.putExtra("steps", steps);
        sendBroadcast(intent);
    }

    /**
     * Get current date in YYYY-MM-DD format
     */
    private String getCurrentDate() {
        return new java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.getDefault())
                .format(new java.util.Date());
    }

    /**
     * Get today's step count
     */
    public int getTodaySteps() {
        String today = getCurrentDate();
        return prefs.getInt("steps_" + today, 0);
    }
}
