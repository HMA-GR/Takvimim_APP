package tr.takvimim.app;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONObject;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.MonthDay;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

final class CalendarAlarms {
    static final String ALARM = "tr.takvimim.app.CALENDAR_ALARM";
    private static final String EVENT = "events";
    private static final String ROUTINE = "routines";
    private static final long DAY = 86400000;

    private static final class Notice {
        final long when;
        final String id;
        final String title;
        final String body;
        final String channel;

        Notice(long when, JSONObject item, String body, String channel) throws Exception {
            this.when = when;
            this.id = item.getString("id");
            this.title = item.getString("title");
            String location = item.optString("location", "");
            this.body = location.isEmpty() ? body : body + " · " + location;
            this.channel = channel;
        }
    }

    static void createChannels(Context context) {
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        manager.createNotificationChannel(new NotificationChannel(EVENT, "Etkinlik hatırlatmaları", NotificationManager.IMPORTANCE_HIGH));
        manager.createNotificationChannel(new NotificationChannel(ROUTINE, "Rutin bildirimleri", NotificationManager.IMPORTANCE_HIGH));
    }

    static boolean canNotify(Context context) {
        return context.getSystemService(NotificationManager.class).areNotificationsEnabled();
    }

    static boolean canExact(Context context) {
        return Build.VERSION.SDK_INT < 31 || context.getSystemService(AlarmManager.class).canScheduleExactAlarms();
    }

    private static long millis(LocalDate day, LocalTime time) {
        return day.atTime(time).atZone(ZoneId.systemDefault()).toInstant().toEpochMilli();
    }

    private static LocalDate day(long millis) {
        return Instant.ofEpochMilli(millis).atZone(ZoneId.systemDefault()).toLocalDate();
    }

    private static void add(List<Notice> notices, long when, long from, Long until, JSONObject item,
                            String body, String channel) throws Exception {
        if (when >= from && (until == null || when <= until)) notices.add(new Notice(when, item, body, channel));
    }

    private static List<Notice> candidates(JSONObject calendar, long from, Long until) throws Exception {
        List<Notice> result = new ArrayList<>();
        JSONArray records = calendar.getJSONArray("records");
        for (int index = 0; index < records.length(); index++) {
            JSONObject item = records.getJSONObject(index).optJSONObject("value");
            if (item == null) continue;
            String kind = item.getString("kind");
            if ("event".equals(kind)) {
                long start = Instant.parse(item.getString("start")).toEpochMilli();
                long end = Instant.parse(item.getString("end")).toEpochMilli();
                String reminderAt = item.optString("reminderAt", "");
                String reminder = item.optString("reminder");
                if (!reminderAt.isEmpty()) {
                    long when = Instant.parse(reminderAt).toEpochMilli();
                    if (when <= start) add(result, when, from, until, item,
                            when == start ? "Etkinlik başlıyor." : "Yaklaşan etkinlik", EVENT);
                } else if (!reminder.isEmpty()) {
                    int minutes = Integer.parseInt(reminder);
                    add(result, start - minutes * 60000L, from, until, item,
                            minutes == 0 ? "Etkinlik başlıyor." : "Etkinliğin başlamasına " + minutes + " dk kaldı.", EVENT);
                }
                if (item.optBoolean("atEnd")) add(result, end, from, until, item, "Etkinlik sona erdi.", EVENT);
            } else if ("important".equals(kind) && !item.optString("remindTime").isEmpty()) {
                LocalDate original = LocalDate.parse(item.getString("date"));
                LocalTime time = LocalTime.parse(item.getString("remindTime"));
                if (item.optBoolean("repeat")) {
                    int firstYear = Math.max(original.getYear(), day(from).getYear());
                    int lastYear = until == null ? firstYear + 8 : day(until).getYear();
                    for (int year = firstYear; year <= lastYear; year++) {
                        if (!MonthDay.from(original).isValidYear(year)) continue;
                        long when = millis(original.withYear(year), time);
                        if (when >= from) {
                            add(result, when, from, until, item, "Önemli Gün", EVENT);
                            if (until == null) break;
                        }
                    }
                } else {
                    add(result, millis(original, time), from, until, item, "Önemli Gün", EVENT);
                }
            }
        }

        JSONArray routines = calendar.getJSONArray("routines");
        for (int index = 0; index < routines.length(); index++) {
            JSONObject item = routines.getJSONObject(index).optJSONObject("value");
            if (item == null || item.optString("routineReminder").isEmpty()) continue;
            LocalDate start = LocalDate.parse(item.getString("date"));
            LocalDate end = start.plusDays(item.getLong("days") - 1);
            LocalTime time = LocalTime.parse(item.getString("routineReminder"));
            LocalDate first = day(from).isAfter(start) ? day(from) : start;
            for (LocalDate date = first; !date.isAfter(end); date = date.plusDays(1)) {
                long when = millis(date, time);
                if (when < from) continue;
                if (until != null && when > until) break;
                add(result, when, from, until, item, "Rutin zamanı.", ROUTINE);
                if (until == null) break;
            }
        }
        result.sort(Comparator.comparingLong(notice -> notice.when));
        return result;
    }

    private static PendingIntent pending(Context context, long when, int flags) {
        Intent intent = new Intent(context, AlarmReceiver.class).setAction(ALARM).putExtra("when", when);
        return PendingIntent.getBroadcast(context, 11, intent, flags | PendingIntent.FLAG_IMMUTABLE);
    }

    static synchronized void schedule(Context context) {
        try {
            SharedPreferences state = context.getSharedPreferences("alarms", Context.MODE_PRIVATE);
            AlarmManager manager = context.getSystemService(AlarmManager.class);
            PendingIntent old = pending(context, 0, PendingIntent.FLAG_NO_CREATE);
            if (old != null) manager.cancel(old);
            long waiting = state.getLong("scheduled", 0);
            state.edit().remove("scheduled").apply();
            if (!canNotify(context)) return;
            JSONObject calendar = new CalendarStore(context).load().getJSONObject("calendar");
            long now = System.currentTimeMillis();
            if (waiting > 0 && waiting <= now) postDue(context, calendar, waiting, now);
            List<Notice> notices = candidates(calendar, now + 1, null);
            if (notices.isEmpty()) return;
            long next = notices.get(0).when;
            PendingIntent alarm = pending(context, next, PendingIntent.FLAG_UPDATE_CURRENT);
            if (canExact(context)) {
                try {
                    manager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, alarm);
                    state.edit().putLong("scheduled", next).apply();
                    return;
                } catch (SecurityException ignored) {
                    // Exact alarm access can be revoked while this method is running.
                }
            }
            manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, alarm);
            state.edit().putLong("scheduled", next).apply();
        } catch (Exception error) {
            Log.w("Takvimim", "Calendar alarms could not be scheduled.", error);
        }
    }

    static synchronized void deliver(Context context, long when) {
        try {
            if (!canNotify(context) || when <= 0) return;
            SharedPreferences state = context.getSharedPreferences("alarms", Context.MODE_PRIVATE);
            if (when != state.getLong("scheduled", 0)) return;
            state.edit().remove("scheduled").apply();
            JSONObject calendar = new CalendarStore(context).load().getJSONObject("calendar");
            postDue(context, calendar, when, System.currentTimeMillis());
        } catch (Exception error) {
            Log.w("Takvimim", "Calendar notification could not be delivered.", error);
        } finally {
            schedule(context);
        }
    }

    private static void postDue(Context context, JSONObject calendar, long when, long now) throws Exception {
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        PendingIntent open = PendingIntent.getActivity(context, 12, new Intent(context, MainActivity.class),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        for (Notice notice : candidates(calendar, Math.max(when, now - DAY), now)) {
            int id = (notice.id + notice.when + notice.body).hashCode();
            manager.notify(id, new Notification.Builder(context, notice.channel)
                    .setSmallIcon(R.drawable.notification_icon).setContentTitle(notice.title)
                    .setContentText(notice.body).setContentIntent(open).setAutoCancel(true)
                    .setOnlyAlertOnce(true).setVisibility(Notification.VISIBILITY_PRIVATE).build());
        }
    }
}
