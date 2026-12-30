package tr.takvimim.app;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONObject;

import java.time.Instant;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.MonthDay;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

final class CalendarAlarms {
    static final String ALARM = "tr.takvimim.app.CALENDAR_ALARM";
    static final String COMPLETE = "tr.takvimim.app.COMPLETE_EVENT";
    private static final String EVENT = "events";
    private static final String ROUTINE = "routines";
    private static final long DAY = 86400000;

    private static final class Notice {
        final long when;
        final String id;
        final String title;
        final String body;
        final String channel;
        final boolean canComplete;

        Notice(long when, JSONObject item, String body, String channel, boolean canComplete) throws Exception {
            this.when = when;
            this.id = item.getString("id");
            this.title = item.getString("title");
            String location = item.optString("location", "");
            this.body = location.isEmpty() ? body : body + " · " + location;
            this.channel = channel;
            this.canComplete = canComplete;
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

    static String eventNotificationStatus(Context context) {
        if (!canNotify(context)) return "app-disabled";
        NotificationChannel channel = context.getSystemService(NotificationManager.class).getNotificationChannel(EVENT);
        if (channel != null && channel.getImportance() == NotificationManager.IMPORTANCE_NONE) return "channel-disabled";
        return canExact(context) ? "ready" : "inexact";
    }

    static Intent eventNotificationSettings(Context context) {
        if ("channel-disabled".equals(eventNotificationStatus(context))) {
            return new Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS)
                    .putExtra(Settings.EXTRA_APP_PACKAGE, context.getPackageName())
                    .putExtra(Settings.EXTRA_CHANNEL_ID, EVENT);
        }
        return new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                .putExtra(Settings.EXTRA_APP_PACKAGE, context.getPackageName());
    }

    private static long millis(LocalDate day, LocalTime time) {
        return day.atTime(time).atZone(ZoneId.systemDefault()).toInstant().toEpochMilli();
    }

    private static LocalDate day(long millis) {
        return Instant.ofEpochMilli(millis).atZone(ZoneId.systemDefault()).toLocalDate();
    }

    private static void add(List<Notice> notices, long when, long from, Long until, JSONObject item,
                            String body, String channel) throws Exception {
        if (when >= from && (until == null || when <= until)) notices.add(new Notice(when, item, body, channel, false));
    }

    private static LocalDate importantDate(int year, LocalDate original, JSONObject rule) throws Exception {
        if (rule == null) {
            return MonthDay.from(original).isValidYear(year) ? original.withYear(year) : null;
        }
        LocalDate month = LocalDate.of(year, rule.getInt("month"), 1);
        int ordinal = rule.getInt("ordinal");
        if (rule.isNull("weekday")) {
            return ordinal == -1 ? month.with(TemporalAdjusters.lastDayOfMonth()) : month.withDayOfMonth(ordinal);
        }
        DayOfWeek weekday = DayOfWeek.of((rule.getInt("weekday") + 6) % 7 + 1);
        return month.with(ordinal == -1 ? TemporalAdjusters.lastInMonth(weekday)
                : TemporalAdjusters.dayOfWeekInMonth(ordinal, weekday));
    }

    private static void importantNotices(List<Notice> result, JSONObject item, long from, Long until) throws Exception {
        JSONArray reminders = item.optJSONArray("importantReminders");
        String remindTime = item.optString("remindTime");
        if (reminders == null && remindTime.isEmpty()) return;
        LocalDate original = LocalDate.parse(item.getString("date"));
        if (reminders != null) {
            ZoneOffset zone = ZoneOffset.ofTotalSeconds(item.getInt("remindGmtOffset") * 60);
            for (int index = 0; index < reminders.length(); index++) {
                JSONObject reminder = reminders.getJSONObject(index);
                addImportantNotice(result, item, from, until, original, LocalDate.parse(reminder.getString("date")),
                        LocalTime.parse(reminder.getString("time")), zone);
            }
            return;
        }
        boolean dated = item.has("remindDate");
        LocalDate reminder = dated ? LocalDate.parse(item.getString("remindDate")) : original;
        ZoneId zone = dated ? ZoneOffset.ofTotalSeconds(item.getInt("remindGmtOffset") * 60) : ZoneId.systemDefault();
        addImportantNotice(result, item, from, until, original, reminder, LocalTime.parse(remindTime), zone);
    }

    private static void addImportantNotice(List<Notice> result, JSONObject item, long from, Long until,
                                           LocalDate original, LocalDate reminder, LocalTime time, ZoneId zone) throws Exception {
        if (!item.optBoolean("repeat")) {
            add(result, reminder.atTime(time).atZone(zone).toInstant().toEpochMilli(), from, until, item, "Önemli Gün", EVENT);
            return;
        }
        long leadDays = ChronoUnit.DAYS.between(reminder, original);
        LocalDate first = Instant.ofEpochMilli(from).atZone(zone).toLocalDate().plusDays(leadDays);
        int firstYear = Math.max(original.getYear(), first.getYear());
        int lastYear = until == null ? firstYear + 8 :
                Instant.ofEpochMilli(until).atZone(zone).toLocalDate().plusDays(leadDays).getYear();
        JSONObject rule = item.optJSONObject("dateRule");
        for (int year = firstYear; year <= lastYear; year++) {
            LocalDate occurrence = importantDate(year, original, rule);
            if (occurrence == null) continue;
            long when = occurrence.minusDays(leadDays).atTime(time).atZone(zone).toInstant().toEpochMilli();
            if (when < from) continue;
            add(result, when, from, until, item, "Önemli Gün", EVENT);
            if (until == null) break;
        }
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
                JSONArray remindersAt = item.optJSONArray("remindersAt");
                String reminderAt = item.optString("reminderAt", "");
                String reminder = item.optString("reminder");
                if (remindersAt != null) {
                    for (int reminderIndex = 0; reminderIndex < remindersAt.length(); reminderIndex++) {
                        long when = Instant.parse(remindersAt.getString(reminderIndex)).toEpochMilli();
                        if (when <= start) add(result, when, from, until, item,
                                when == start ? "Etkinlik başlıyor." : "Yaklaşan etkinlik", EVENT);
                    }
                } else if (!reminderAt.isEmpty()) {
                    long when = Instant.parse(reminderAt).toEpochMilli();
                    if (when <= start) add(result, when, from, until, item,
                            when == start ? "Etkinlik başlıyor." : "Yaklaşan etkinlik", EVENT);
                } else if (!reminder.isEmpty()) {
                    int minutes = Integer.parseInt(reminder);
                    add(result, start - minutes * 60000L, from, until, item,
                            minutes == 0 ? "Etkinlik başlıyor." : "Etkinliğin başlamasına " + minutes + " dk kaldı.", EVENT);
                }
                if (item.optBoolean("atEnd") && !item.optBoolean("completed")
                        && end >= from && (until == null || end <= until)) {
                    result.add(new Notice(end, item, "Etkinlik sona erdi.", EVENT, true));
                }
            } else if ("important".equals(kind)) {
                importantNotices(result, item, from, until);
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
            Notification.Builder builder = new Notification.Builder(context, notice.channel)
                    .setSmallIcon(R.drawable.notification_icon).setContentTitle(notice.title)
                    .setContentText(notice.body).setContentIntent(open).setAutoCancel(true)
                    .setOnlyAlertOnce(true).setVisibility(Notification.VISIBILITY_PRIVATE);
            if (notice.canComplete) {
                Intent intent = new Intent(context, AlarmReceiver.class).setAction(COMPLETE)
                        .setData(new Uri.Builder().scheme("takvimim").authority("complete")
                                .appendPath(notice.id).appendPath(Long.toString(notice.when)).build())
                        .putExtra("id", notice.id).putExtra("when", notice.when).putExtra("notification", id);
                PendingIntent complete = PendingIntent.getBroadcast(context, 13, intent,
                        PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
                builder.addAction(new Notification.Action.Builder(null, "Tamamlandı", complete).build());
            }
            manager.notify(id, builder.build());
        }
    }

    static void complete(Context context, Intent notification) {
        String id = notification.getStringExtra("id");
        if (id == null || !id.matches("[a-zA-Z0-9_-]{1,80}")) return;
        try {
            if (new CalendarStore(context).completeEvent(id, notification.getLongExtra("when", 0))) {
                MainActivity.notifyCalendarChanged();
            }
            context.getSystemService(NotificationManager.class).cancel(notification.getIntExtra("notification", 0));
        } catch (Exception error) {
            Log.w("Takvimim", "Calendar event could not be completed.", error);
        }
    }
}
