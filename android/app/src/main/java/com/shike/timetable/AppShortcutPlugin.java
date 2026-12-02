package com.shike.timetable;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "AppShortcut")
public class AppShortcutPlugin extends Plugin {
    @PluginMethod
    public void open(PluginCall call) {
        String id = call.getString("id", "");
        if (!"pinduoduo-package".equals(id)) {
            call.reject("未知的快捷链接");
            return;
        }

        Intent intent = new Intent(Intent.ACTION_VIEW,
            Uri.parse("pinduoduo://com.xunmeng.pinduoduo/mdkd/package"));
        intent.setPackage("com.xunmeng.pinduoduo");
        try {
            getActivity().startActivity(intent);
            call.resolve();
        } catch (ActivityNotFoundException | SecurityException error) {
            call.reject("未安装拼多多，或当前版本不支持此包裹页面链接", error);
        }
    }
}
