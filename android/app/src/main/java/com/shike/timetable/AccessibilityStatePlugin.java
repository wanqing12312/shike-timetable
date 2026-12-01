package com.shike.timetable;

import android.content.Context;
import android.database.ContentObserver;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.accessibilityservice.AccessibilityServiceInfo;
import android.view.accessibility.AccessibilityManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "AccessibilityState")
public class AccessibilityStatePlugin extends Plugin {
    private AccessibilityManager manager;
    private final AccessibilityManager.AccessibilityStateChangeListener stateListener = enabled -> publish();
    private final AccessibilityManager.TouchExplorationStateChangeListener touchListener = enabled -> publish();
    private final AccessibilityManager.AccessibilityServicesStateChangeListener servicesListener = manager -> publish();
    private final ContentObserver settingsObserver = new ContentObserver(new Handler(Looper.getMainLooper())) {
        @Override
        public void onChange(boolean selfChange) {
            publish();
        }
    };

    @Override
    public void load() {
        manager = (AccessibilityManager) getContext().getSystemService(Context.ACCESSIBILITY_SERVICE);
        if (manager != null) {
            manager.addAccessibilityStateChangeListener(stateListener);
            manager.addTouchExplorationStateChangeListener(touchListener);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                manager.addAccessibilityServicesStateChangeListener(servicesListener);
            }
        }
        getContext().getContentResolver().registerContentObserver(
            Settings.Secure.getUriFor(Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES), false, settingsObserver);
        getContext().getContentResolver().registerContentObserver(
            Settings.Secure.getUriFor(Settings.Secure.ACCESSIBILITY_ENABLED), false, settingsObserver);
    }

    @PluginMethod
    public void getState(PluginCall call) {
        call.resolve(state());
    }

    private JSObject state() {
        JSObject result = new JSObject();
        boolean serviceEnabled = manager != null &&
            !manager.getEnabledAccessibilityServiceList(AccessibilityServiceInfo.FEEDBACK_ALL_MASK).isEmpty();
        String enabledServices = Settings.Secure.getString(
            getContext().getContentResolver(), Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES);
        boolean systemEnabled = Settings.Secure.getInt(
            getContext().getContentResolver(), Settings.Secure.ACCESSIBILITY_ENABLED, 0) == 1;
        result.put("enabled", serviceEnabled || (systemEnabled && enabledServices != null && !enabledServices.isEmpty()));
        result.put("touchExplorationEnabled", manager != null && manager.isTouchExplorationEnabled());
        return result;
    }

    private void publish() {
        notifyListeners("accessibilityStateChanged", state());
    }

    @Override
    protected void handleOnDestroy() {
        getContext().getContentResolver().unregisterContentObserver(settingsObserver);
        if (manager != null) {
            manager.removeAccessibilityStateChangeListener(stateListener);
            manager.removeTouchExplorationStateChangeListener(touchListener);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                manager.removeAccessibilityServicesStateChangeListener(servicesListener);
            }
        }
        super.handleOnDestroy();
    }
}
