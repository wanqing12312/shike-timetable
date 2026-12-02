package com.shike.timetable;

import android.Manifest;
import android.database.Cursor;
import android.provider.CalendarContract;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.HashSet;
import java.util.Set;

@CapacitorPlugin(name = "CalendarImport", permissions = {
    @Permission(alias = "calendar", strings = { Manifest.permission.READ_CALENDAR })
})
public class CalendarImportPlugin extends Plugin {
    private static final long DAY = 86_400_000L;
    private static final int MAX_EVENTS = 1000;

    @PluginMethod
    public void requestAccess(PluginCall call) {
        if (getPermissionState("calendar") == PermissionState.GRANTED) {
            JSObject result = new JSObject();
            result.put("granted", true);
            call.resolve(result);
        } else {
            requestPermissionForAlias("calendar", call, "permissionResult");
        }
    }

    @PermissionCallback
    private void permissionResult(PluginCall call) {
        JSObject result = new JSObject();
        result.put("granted", getPermissionState("calendar") == PermissionState.GRANTED);
        call.resolve(result);
    }

    @PluginMethod
    public void listCalendars(PluginCall call) {
        if (!hasAccess(call)) return;
        execute(() -> {
            JSArray calendars = new JSArray();
            String[] columns = {
                CalendarContract.Calendars._ID,
                CalendarContract.Calendars.CALENDAR_DISPLAY_NAME,
                CalendarContract.Calendars.ACCOUNT_NAME
            };
            try (Cursor cursor = getContext().getContentResolver().query(
                CalendarContract.Calendars.CONTENT_URI, columns,
                CalendarContract.Calendars.VISIBLE + "=1", null,
                CalendarContract.Calendars.CALENDAR_DISPLAY_NAME + " ASC")) {
                if (cursor != null) while (cursor.moveToNext()) {
                    JSObject item = new JSObject();
                    item.put("id", cursor.getLong(0));
                    item.put("name", cursor.getString(1));
                    item.put("account", cursor.getString(2));
                    calendars.put(item);
                }
                JSObject result = new JSObject();
                result.put("calendars", calendars);
                call.resolve(result);
            } catch (SecurityException error) {
                call.reject("没有日历读取权限", error);
            } catch (Exception error) {
                call.reject("无法读取手机日历", error);
            }
        });
    }

    @PluginMethod
    public void listEvents(PluginCall call) {
        if (!hasAccess(call)) return;
        Long start = call.getLong("start");
        Long end = call.getLong("end");
        JSArray ids = call.getArray("calendarIds");
        if (start == null || end == null || start >= end || end - start > 366 * DAY || ids == null || ids.length() == 0) {
            call.reject("请选择日历和不超过 366 天的日期范围");
            return;
        }
        Set<Long> selected = new HashSet<>();
        for (int i = 0; i < ids.length(); i++) {
            long id = ids.optLong(i, -1);
            if (id >= 0) selected.add(id);
        }
        if (selected.isEmpty()) {
            call.reject("请选择至少一个日历");
            return;
        }
        execute(() -> readEvents(call, start, end, selected));
    }

    private void readEvents(PluginCall call, long start, long end, Set<Long> selected) {
        JSArray events = new JSArray();
        String[] columns = {
            CalendarContract.Instances.EVENT_ID,
            CalendarContract.Instances.CALENDAR_ID,
            CalendarContract.Instances.BEGIN,
            CalendarContract.Instances.END,
            CalendarContract.Instances.TITLE,
            CalendarContract.Instances.DESCRIPTION,
            CalendarContract.Instances.EVENT_LOCATION,
            CalendarContract.Instances.ALL_DAY,
            CalendarContract.Instances.RRULE,
            CalendarContract.Instances.ORIGINAL_INSTANCE_TIME,
            CalendarContract.Instances.STATUS,
            CalendarContract.Instances.ORIGINAL_ID
        };
        try (Cursor cursor = CalendarContract.Instances.query(
            getContext().getContentResolver(), columns, start, end)) {
            if (cursor != null) while (cursor.moveToNext()) {
                long calendarId = cursor.getLong(1);
                if (!selected.contains(calendarId) || cursor.getInt(10) == CalendarContract.Events.STATUS_CANCELED) continue;
                if (events.length() >= MAX_EVENTS) {
                    call.reject("日程超过 1000 条，请缩短导入范围");
                    return;
                }
                long begin = cursor.getLong(2);
                long original = cursor.isNull(9) ? 0 : cursor.getLong(9);
                long parentId = cursor.isNull(11) ? 0 : cursor.getLong(11);
                String recurrence = cursor.getString(8);
                JSObject item = new JSObject();
                item.put("eventId", parentId > 0 ? parentId : cursor.getLong(0));
                item.put("calendarId", calendarId);
                item.put("begin", begin);
                item.put("end", cursor.getLong(3));
                item.put("title", cursor.getString(4));
                item.put("description", cursor.getString(5));
                item.put("location", cursor.getString(6));
                item.put("allDay", cursor.getInt(7) == 1);
                item.put("occurrence", (recurrence != null && !recurrence.isEmpty()) || original > 0 || parentId > 0
                    ? (original > 0 ? original : begin) : 0);
                events.put(item);
            }
            JSObject result = new JSObject();
            result.put("events", events);
            call.resolve(result);
        } catch (SecurityException error) {
            call.reject("没有日历读取权限", error);
        } catch (Exception error) {
            call.reject("读取日程失败，请检查手机日历是否可用", error);
        }
    }

    private boolean hasAccess(PluginCall call) {
        if (getPermissionState("calendar") == PermissionState.GRANTED) return true;
        call.reject("没有日历读取权限");
        return false;
    }
}
