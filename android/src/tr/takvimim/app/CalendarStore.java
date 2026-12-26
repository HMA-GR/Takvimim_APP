package tr.takvimim.app;

import android.content.Context;
import android.util.AtomicFile;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.UUID;

final class CalendarStore {
    static final int MAX_BYTES = 8 * 1024 * 1024;
    private static final Object LOCK = new Object();
    private final AtomicFile file;

    CalendarStore(Context context) {
        file = new AtomicFile(new File(context.getFilesDir(), "takvimim.json"));
    }

    private JSONObject read() throws Exception {
        try (InputStream input = file.openRead()) {
            return new JSONObject(readText(input, MAX_BYTES + 1024));
        } catch (FileNotFoundException error) {
            if (file.getBaseFile().exists()) throw error;
            JSONObject calendar = new JSONObject()
                    .put("format", "takvimim").put("version", 1)
                    .put("types", new JSONArray()).put("records", new JSONArray()).put("routines", new JSONArray());
            JSONObject initial = new JSONObject().put("replica", UUID.randomUUID().toString()).put("calendar", calendar);
            write(initial);
            return initial;
        }
    }

    JSONObject load() throws Exception {
        synchronized (LOCK) {
            return withRevision(read());
        }
    }

    JSONObject save(String revision, JSONObject calendar) throws Exception {
        synchronized (LOCK) {
            JSONObject current = withRevision(read());
            if (!current.getString("revision").equals(revision)) return current.put("conflict", true);
            verify(calendar);
            JSONObject next = new JSONObject().put("replica", current.getString("replica")).put("calendar", calendar);
            write(next);
            return withRevision(next);
        }
    }

    boolean completeEvent(String id, long expectedEnd) throws Exception {
        synchronized (LOCK) {
            JSONObject state = read();
            JSONObject calendar = state.getJSONObject("calendar");
            JSONArray records = calendar.getJSONArray("records");
            for (int index = 0; index < records.length(); index++) {
                JSONObject entry = records.getJSONObject(index);
                if (!id.equals(entry.optString("id"))) continue;
                JSONObject event = entry.optJSONObject("value");
                if (event == null || !"event".equals(event.optString("kind")) || event.optBoolean("completed")
                        || !event.optBoolean("atEnd")
                        || Instant.parse(event.getString("end")).toEpochMilli() != expectedEnd) return false;
                String replica = state.getString("replica");
                JSONObject clock = entry.getJSONObject("clock");
                long counter = clock.optLong(replica, 0);
                if (counter >= 9007199254740991L) throw new IllegalStateException("Takvim sürüm sınırına ulaştı.");
                clock.put(replica, counter + 1);
                event.put("completed", true);
                calendar.put("version", Math.max(calendar.getInt("version"), 3));
                write(state);
                return true;
            }
            return false;
        }
    }

    static void verify(JSONObject calendar) throws Exception {
        int version = calendar.optInt("version");
        if (!"takvimim".equals(calendar.optString("format")) || version < 1 || version > 7
                || calendar.optJSONArray("types") == null || calendar.optJSONArray("records") == null
                || calendar.optJSONArray("routines") == null) {
            throw new IllegalArgumentException("Takvim dosyası bu sürümle uyumlu değil.");
        }
    }

    private void write(JSONObject data) throws Exception {
        byte[] bytes = data.toString().getBytes(StandardCharsets.UTF_8);
        if (bytes.length > MAX_BYTES) throw new IllegalArgumentException("Takvim dosyası çok büyük.");
        FileOutputStream stream = file.startWrite();
        try {
            stream.write(bytes);
            file.finishWrite(stream);
        } catch (Exception error) {
            file.failWrite(stream);
            throw error;
        }
    }

    private static JSONObject withRevision(JSONObject state) throws Exception {
        byte[] bytes = state.getJSONObject("calendar").toString().getBytes(StandardCharsets.UTF_8);
        return state.put("revision", hex(MessageDigest.getInstance("SHA-256").digest(bytes)));
    }

    static String hex(byte[] bytes) {
        StringBuilder result = new StringBuilder(bytes.length * 2);
        for (byte value : bytes) result.append(Character.forDigit((value >>> 4) & 15, 16))
                .append(Character.forDigit(value & 15, 16));
        return result.toString();
    }

    static String readText(InputStream input, int limit) throws Exception {
        if (input == null) throw new IllegalArgumentException("Dosya açılamadı.");
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        byte[] buffer = new byte[8192];
        int size;
        while ((size = input.read(buffer)) != -1) {
            if (output.size() + size > limit) throw new IllegalArgumentException("Dosya çok büyük.");
            output.write(buffer, 0, size);
        }
        return output.toString(StandardCharsets.UTF_8.name());
    }
}
