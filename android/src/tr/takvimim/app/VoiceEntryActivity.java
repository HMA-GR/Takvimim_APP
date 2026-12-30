package tr.takvimim.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.os.Bundle;
import android.speech.RecognizerIntent;
import android.view.View;
import android.widget.TextView;

import java.util.ArrayList;

public final class VoiceEntryActivity extends Activity {
    private static final int RECOGNIZE = 1;
    private TextView status;
    private View retry;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        setContentView(R.layout.voice_entry);
        status = findViewById(R.id.voice_status);
        retry = findViewById(R.id.voice_retry);
        retry.setOnClickListener(button -> recognize());
        findViewById(R.id.voice_close).setOnClickListener(button -> finish());
        if (state == null) recognize();
    }

    @SuppressWarnings("deprecation") private void recognize() {
        retry.setVisibility(View.GONE);
        status.setText(R.string.voice_entry_prompt);
        Intent request = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE, "tr-TR")
                .putExtra(RecognizerIntent.EXTRA_PROMPT, getString(R.string.voice_entry_prompt))
                .putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
                .putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true);
        try {
            startActivityForResult(request, RECOGNIZE);
        } catch (ActivityNotFoundException | SecurityException error) {
            status.setText(R.string.voice_entry_unavailable);
            retry.setVisibility(View.VISIBLE);
        }
    }

    @Override @SuppressWarnings("deprecation") protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request != RECOGNIZE) return;
        if (result == RESULT_CANCELED) {
            finish();
            return;
        }
        ArrayList<String> results = result == RESULT_OK && data != null
                ? data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS) : null;
        String transcript = results == null || results.isEmpty() ? null : results.get(0);
        if (transcript == null || transcript.trim().isEmpty()) {
            status.setText(R.string.voice_entry_no_result);
            retry.setVisibility(View.VISIBLE);
            return;
        }
        startActivity(new Intent(this, MainActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP)
                .putExtra(MainActivity.VOICE_TRANSCRIPT, transcript.substring(0, Math.min(transcript.length(), 500))));
        finish();
    }
}
