package com.elearning.smartflash;

import android.app.Application;

import com.elearning.smartflash.data.local.db.AppDatabase;
import com.elearning.smartflash.data.local.prefs.TokenManager;
import com.elearning.smartflash.data.remote.api.RetrofitClient;
import com.elearning.smartflash.util.ThemeManager;
import com.elearning.smartflash.worker.WorkManagerSync;

/**
 * Application entry point for SmartFlash Android Native client.
 */
public class SmartFlashApp extends Application {

    @Override
    public void onCreate() {
        super.onCreate();
        ThemeManager.applySavedTheme(this);
        TokenManager.getInstance(this);
        RetrofitClient.getInstance(this);
        AppDatabase.getInstance(this);
        WorkManagerSync.schedulePeriodicSync(this);
    }
}
