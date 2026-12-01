package com.shike.timetable;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(android.os.Bundle savedInstanceState) {
        registerPlugin(CampusPortalPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
