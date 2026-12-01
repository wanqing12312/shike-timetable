package com.shike.timetable;

import android.app.Activity;
import android.content.Intent;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "CampusPortal")
public class CampusPortalPlugin extends Plugin {
    @PluginMethod
    public void open(PluginCall call) {
        String url = call.getString("url", "").trim();
        if (!CampusPortalActivity.isAllowedUrl(url)) {
            call.reject("请填写学校教务系统网址");
            return;
        }
        Intent intent = new Intent(getContext(), CampusPortalActivity.class);
        intent.putExtra("url", url);
        startActivityForResult(call, intent, "portalResult");
    }

    @ActivityCallback
    private void portalResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            call.reject("已取消教务系统同步");
            return;
        }
        String rawSchedule = result.getData().getStringExtra("schedule");
        if (rawSchedule == null || rawSchedule.isEmpty()) {
            call.reject("没有读取到课表内容");
            return;
        }
        try {
            JSObject data = new JSObject(rawSchedule);
            call.resolve(data);
            notifyListeners("scheduleImported", data);
        } catch (Exception error) {
            call.reject("课表数据解析失败", error);
        }
    }
}
