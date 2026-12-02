package com.shike.timetable;

import com.getcapacitor.BridgeActivity;
import android.graphics.Color;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(android.os.Bundle savedInstanceState) {
        registerPlugin(CampusPortalPlugin.class);
        registerPlugin(AccessibilityStatePlugin.class);
        registerPlugin(CalendarImportPlugin.class);
        registerPlugin(AppShortcutPlugin.class);
        super.onCreate(savedInstanceState);
        getWindow().setStatusBarColor(Color.rgb(23, 42, 74));
    }
}
