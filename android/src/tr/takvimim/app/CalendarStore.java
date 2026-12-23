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

    static void verify(JSONObject calendar) throws Exception {
        int version = calendar.optInt("version");
        if (!"takvimim".equals(calendar.optString("format")) || (version != 1 && version != 2)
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
