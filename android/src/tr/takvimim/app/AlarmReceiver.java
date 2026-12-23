package tr.takvimim.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public final class AlarmReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context context, Intent intent) {
        PendingResult pending = goAsync();
        new Thread(() -> {
            try {
                CalendarAlarms.createChannels(context);
                if (CalendarAlarms.ALARM.equals(intent.getAction())) {
                    CalendarAlarms.deliver(context, intent.getLongExtra("when", 0));
                } else if (CalendarAlarms.COMPLETE.equals(intent.getAction())) {
                    CalendarAlarms.complete(context, intent);
                } else {
                    CalendarAlarms.schedule(context);
                }
            } finally {
                pending.finish();
            }
        }, "Takvimim alarms").start();
    }
}
