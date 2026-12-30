package tr.takvimim.app;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.window.OnBackInvokedDispatcher;

import org.json.JSONObject;
import org.json.JSONTokener;

import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.lang.ref.WeakReference;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.HashMap;
import java.util.Collections;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class MainActivity extends Activity {
    private static final String VOICE_TOKEN = "tr.takvimim.app.VOICE_TOKEN";
    private static String pendingVoiceToken;
    private static String pendingVoiceTranscript;
    private static volatile WeakReference<MainActivity> active = new WeakReference<>(null);
    private static final String PAGE = "https://appassets.androidplatform.net/index.html";
    private static final Map<String, String> ASSETS;
    static {
        Map<String, String> assets = new HashMap<>();
        assets.put("/index.html", "text/html");
        assets.put("/calendar-data.js", "text/javascript");
        assets.put("/platform.js", "text/javascript");
        assets.put("/voice-command.js", "text/javascript");
        assets.put("/turkiye-tatilleri.js", "text/javascript");
        assets.put("/app.js", "text/javascript");
        assets.put("/fonts/Ubuntu-Regular.ttf", "font/ttf");
        assets.put("/fonts/Ubuntu-Bold.ttf", "font/ttf");
        ASSETS = Collections.unmodifiableMap(assets);
    }
    private static final int IMPORT = 101, EXPORT = 102;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private WebView view;
    private CalendarStore store;
    private LanClient lan;
    private String documentRequest;
    private String documentContents;
    private String voiceTranscript;
    private boolean backPending;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        readVoiceTranscript(getIntent());
        store = new CalendarStore(getApplicationContext());
        lan = new LanClient(getApplicationContext());
        CalendarAlarms.createChannels(this);
        view = new WebView(this);
        view.getSettings().setJavaScriptEnabled(true);
        view.getSettings().setDomStorageEnabled(true);
        view.getSettings().setAllowFileAccess(false);
        view.getSettings().setAllowContentAccess(false);
        view.getSettings().setSupportMultipleWindows(false);
        view.getSettings().setMixedContentMode(android.webkit.WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        view.setBackgroundColor(Color.WHITE);
        view.addJavascriptInterface(new Bridge(), "TakvimAndroid");
        view.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView webView, WebResourceRequest request) {
                return !PAGE.equals(request.getUrl().toString());
            }

            @Override public WebResourceResponse shouldInterceptRequest(WebView webView, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String path = uri.getPath();
                if ("https".equals(uri.getScheme()) && "appassets.androidplatform.net".equals(uri.getHost())
                        && "GET".equals(request.getMethod()) && ASSETS.containsKey(path)) {
                    try {
                        String type = ASSETS.get(path);
                        String encoding = type.startsWith("font/") ? null : "UTF-8";
                        return new WebResourceResponse(type, encoding, getAssets().open("web" + path));
                    } catch (java.io.IOException ignored) {
                        // Missing packaged assets should never fall through to the network.
                    }
                }
                return new WebResourceResponse("text/plain", "UTF-8", 403, "Blocked",
                        Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
            }
        });
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.WHITE);
        root.addView(view, new FrameLayout.LayoutParams(-1, -1));
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                android.graphics.Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                android.graphics.Insets keyboard = insets.getInsets(WindowInsets.Type.ime());
                v.setPadding(bars.left, bars.top, bars.right, Math.max(bars.bottom, keyboard.bottom));
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(root);
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::handleBack);
        }
        view.loadUrl(PAGE);
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        readVoiceTranscript(intent);
    }

    static Intent voiceDraftIntent(Activity source, String transcript) {
        pendingVoiceToken = UUID.randomUUID().toString();
        pendingVoiceTranscript = transcript.substring(0, Math.min(transcript.length(), 500));
        return new Intent(source, MainActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP)
                .putExtra(VOICE_TOKEN, pendingVoiceToken);
    }

    private boolean readVoiceTranscript(Intent intent) {
        if (intent == null) return false;
        String token = intent.getStringExtra(VOICE_TOKEN);
        if (pendingVoiceToken == null || !pendingVoiceToken.equals(token)) return false;
        intent.removeExtra(VOICE_TOKEN);
        voiceTranscript = pendingVoiceTranscript;
        pendingVoiceToken = null;
        pendingVoiceTranscript = null;
        return true;
    }

    @Override protected void onResume() {
        super.onResume();
        active = new WeakReference<>(this);
        if (store != null) worker.execute(() -> CalendarAlarms.schedule(getApplicationContext()));
        if (view != null) view.evaluateJavascript("window.takvimResume && window.takvimResume()", null);
    }

    @Override protected void onPause() {
        if (active.get() == this) active.clear();
        if (view != null) view.evaluateJavascript("window.takvimPause?.()", null);
        super.onPause();
    }

    static void notifyCalendarChanged() {
        MainActivity activity = active.get();
        if (activity != null) activity.runOnUiThread(() -> {
            if (activity.view != null) {
                activity.view.evaluateJavascript("window.takvimCalendarChanged && window.takvimCalendarChanged()", null);
            }
        });
    }

    @Override @SuppressWarnings("deprecation") public void onBackPressed() {
        handleBack();
    }

    private void handleBack() {
        if (view == null || backPending || isFinishing()) return;
        backPending = true;
        view.evaluateJavascript("window.takvimBack?.()", value -> {
            backPending = false;
            if (view != null && !isFinishing() && "false".equals(value)) finish();
        });
    }

    @Override protected void onDestroy() {
        worker.shutdown();
        if (view != null) {
            view.removeJavascriptInterface("TakvimAndroid");
            ((FrameLayout) view.getParent()).removeView(view);
            view.destroy();
            view = null;
        }
        super.onDestroy();
    }

    public final class Bridge {
        @JavascriptInterface public void call(String id, String name, String argument) {
            if (argument.length() > CalendarStore.MAX_BYTES + 1024 || !id.matches("[0-9]{1,12}")) {
                reply(id, null, "İşlem verisi çok büyük veya geçersiz.");
                return;
            }
            worker.execute(() -> {
                try {
                    Object payload = new JSONTokener(argument).nextValue();
                    switch (name) {
                        case "load":
                            reply(id, store.load(), null);
                            return;
                        case "takeVoiceTranscript":
                            runOnUiThread(() -> {
                                String transcript = voiceTranscript;
                                voiceTranscript = null;
                                reply(id, transcript, null);
                            });
                            return;
                        case "eventNotificationStatus":
                            reply(id, CalendarAlarms.eventNotificationStatus(MainActivity.this), null);
                            return;
                        case "openEventNotificationSettings":
                            runOnUiThread(() -> openSettings(id, CalendarAlarms.eventNotificationSettings(MainActivity.this)));
                            return;
                        case "openExactAlarmSettings":
                            if (Build.VERSION.SDK_INT >= 31) {
                                Intent settings = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,
                                        Uri.parse("package:" + getPackageName()));
                                runOnUiThread(() -> openSettings(id, settings));
                            } else reply(id, null, null);
                            return;
                        case "save":
                            JSONObject request = (JSONObject) payload;
                            JSONObject result = store.save(request.getString("revision"), request.getJSONObject("calendar"));
                            CalendarAlarms.schedule(getApplicationContext());
                            reply(id, result, null);
                            return;
                        case "import":
                            runOnUiThread(() -> chooseDocument(id, null));
                            return;
                        case "export":
                            CalendarStore.verify((JSONObject) payload);
                            runOnUiThread(() -> chooseDocument(id, payload.toString()));
                            return;
                        case "pairInfo":
                            JSONObject pairing = lan.pairing();
                            reply(id, pairing == null ? null : new JSONObject().put("address", pairing.getString("address")), null);
                            return;
                        case "pairSet":
                            lan.pair((String) payload);
                            reply(id, true, null);
                            return;
                        case "pairForget":
                            lan.forget();
                            reply(id, true, null);
                            return;
                        case "lanSnapshot":
                            reply(id, lan.snapshot(), null);
                            return;
                        case "lanApply":
                            reply(id, lan.apply((JSONObject) payload), null);
                            return;
                        default:
                            reply(id, null, "İşlem desteklenmiyor.");
                    }
                } catch (Exception error) {
                    reply(id, null, message(error));
                }
            });
        }
    }

    private void openSettings(String id, Intent settings) {
        try {
            startActivity(settings);
            reply(id, null, null);
        } catch (RuntimeException error) {
            reply(id, null, "Android ayarları açılamadı.");
        }
    }

    private static String message(Exception error) {
        return error.getMessage() == null ? "İşlem tamamlanamadı." : error.getMessage();
    }

    private void reply(String id, Object value, String error) {
        runOnUiThread(() -> {
            if (view == null || isFinishing()) return;
            try {
                JSONObject result = new JSONObject();
                if (error != null) result.put("error", error);
                else result.put("value", value == null ? JSONObject.NULL : value);
                view.evaluateJavascript("window.takvimAndroidResult(" + JSONObject.quote(id) + ",JSON.parse("
                        + JSONObject.quote(result.toString()) + "))", null);
            } catch (Exception ignored) {
                // The user may already have closed the calendar.
            }
        });
    }

    @SuppressWarnings("deprecation") private void chooseDocument(String id, String contents) {
        if (documentRequest != null) {
            reply(id, null, "Diğer dosya işlemi sürüyor.");
            return;
        }
        documentRequest = id;
        documentContents = contents;
        Intent action = new Intent(contents == null ? Intent.ACTION_OPEN_DOCUMENT : Intent.ACTION_CREATE_DOCUMENT);
        action.addCategory(Intent.CATEGORY_OPENABLE).setType(contents == null ? "*/*" : "application/json");
        if (contents != null) action.putExtra(Intent.EXTRA_TITLE, "Takvimim-yedek.json");
        try {
            startActivityForResult(action, contents == null ? IMPORT : EXPORT);
        } catch (Exception error) {
            documentRequest = null;
            documentContents = null;
            reply(id, null, message(error));
        }
    }

    @Override @SuppressWarnings("deprecation") protected void onActivityResult(int request, int status, Intent data) {
        super.onActivityResult(request, status, data);
        if ((request != IMPORT && request != EXPORT) || documentRequest == null) return;
        String id = documentRequest;
        String contents = documentContents;
        documentRequest = null;
        documentContents = null;
        if (status != RESULT_OK || data == null || data.getData() == null) {
            reply(id, request == IMPORT ? null : false, null);
            return;
        }
        Uri uri = data.getData();
        worker.execute(() -> {
            try {
                if (request == IMPORT) {
                    try (InputStream input = getContentResolver().openInputStream(uri)) {
                        reply(id, CalendarStore.readText(input, CalendarStore.MAX_BYTES), null);
                    }
                } else {
                    try (OutputStream output = getContentResolver().openOutputStream(uri, "wt")) {
                        if (output == null) throw new IllegalStateException("Yedek dosyası açılamadı.");
                        output.write(contents.getBytes(StandardCharsets.UTF_8));
                    }
                    reply(id, true, null);
                }
            } catch (Exception error) {
                reply(id, null, message(error));
            }
        });
    }
}
