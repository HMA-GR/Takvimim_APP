package tr.takvimim.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.util.Base64;

import org.json.JSONObject;

import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.Inet4Address;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.cert.CertificateException;
import java.security.cert.X509Certificate;
import java.util.Locale;

import javax.net.ssl.HttpsURLConnection;
import javax.net.ssl.SSLContext;
import javax.net.ssl.TrustManager;
import javax.net.ssl.X509TrustManager;

final class LanClient {
    private final SharedPreferences settings;

    LanClient(Context context) {
        settings = context.getSharedPreferences("lan", Context.MODE_PRIVATE);
    }

    JSONObject pairing() throws Exception {
        String value = settings.getString("pairing", null);
        return value == null ? null : new JSONObject(value);
    }

    void pair(String code) throws Exception {
        JSONObject pairing;
        try {
            byte[] bytes = Base64.decode(code.trim(), Base64.URL_SAFE | Base64.NO_WRAP | Base64.NO_PADDING);
            pairing = new JSONObject(new String(bytes, StandardCharsets.UTF_8));
            validate(pairing);
        } catch (Exception error) {
            throw new IllegalArgumentException("Windows eşleştirme kodu geçersiz.");
        }
        request(pairing, "/snapshot", null);
        if (!settings.edit().putString("pairing", pairing.toString()).commit()) {
            throw new IllegalStateException("Eşleştirme kaydedilemedi.");
        }
    }

    void forget() {
        settings.edit().remove("pairing").apply();
    }

    JSONObject snapshot() throws Exception {
        return request(pairing(), "/snapshot", null);
    }

    JSONObject apply(JSONObject payload) throws Exception {
        return request(pairing(), "/apply", payload);
    }

    private static void validate(JSONObject pairing) throws Exception {
        if (pairing == null || pairing.optInt("version") != 1) {
            throw new IllegalArgumentException("Windows eşleştirmesi bulunamadı.");
        }
        String address = pairing.getString("address");
        if (!address.matches("(?:[0-9]{1,3}\\.){3}[0-9]{1,3}")) {
            throw new IllegalArgumentException("Yerel ağ adresi geçersiz.");
        }
        InetAddress ip = InetAddress.getByName(address);
        int port = pairing.getInt("port");
        if (!(ip instanceof Inet4Address) || !ip.isSiteLocalAddress() || port < 1 || port > 65535
                || !pairing.getString("fingerprint").matches("[a-fA-F0-9]{64}")
                || !pairing.getString("token").matches("[a-fA-F0-9]{64}")) {
            throw new IllegalArgumentException("Windows eşleştirme kodu geçersiz.");
        }
    }

    private static JSONObject request(JSONObject pairing, String endpoint, JSONObject payload) throws Exception {
        validate(pairing);
        String address = pairing.getString("address");
        final String fingerprint = pairing.getString("fingerprint").toLowerCase(Locale.ROOT);
        X509TrustManager pin = new X509TrustManager() {
            @Override public X509Certificate[] getAcceptedIssuers() { return new X509Certificate[0]; }

            @Override public void checkClientTrusted(X509Certificate[] chain, String authType) throws CertificateException {
                throw new CertificateException("Client certificates are not accepted.");
            }

            @Override public void checkServerTrusted(X509Certificate[] chain, String authType) throws CertificateException {
                if (chain == null || chain.length == 0) throw new CertificateException("Missing paired certificate.");
                chain[0].checkValidity();
                try {
                    String found = CalendarStore.hex(MessageDigest.getInstance("SHA-256").digest(chain[0].getEncoded()));
                    if (!MessageDigest.isEqual(found.getBytes(StandardCharsets.US_ASCII),
                            fingerprint.getBytes(StandardCharsets.US_ASCII))) {
                        throw new CertificateException("Windows sertifikası eşleşmedi.");
                    }
                } catch (java.security.GeneralSecurityException error) {
                    throw new CertificateException(error);
                }
            }
        };

        SSLContext tls = SSLContext.getInstance("TLS");
        tls.init(null, new TrustManager[]{pin}, null);
        URL url = new URL("https", address, pairing.getInt("port"), endpoint);
        HttpsURLConnection connection = (HttpsURLConnection) url.openConnection(java.net.Proxy.NO_PROXY);
        try {
            connection.setSSLSocketFactory(tls.getSocketFactory());
            // The address and the exact certificate come from the same user-approved pairing code.
            connection.setHostnameVerifier((host, session) -> address.equals(host));
            connection.setInstanceFollowRedirects(false);
            connection.setConnectTimeout(6000);
            connection.setReadTimeout(12000);
            connection.setRequestProperty("Authorization", "Bearer " + pairing.getString("token"));
            if (payload != null) {
                byte[] bytes = payload.toString().getBytes(StandardCharsets.UTF_8);
                if (bytes.length > CalendarStore.MAX_BYTES + 1024) throw new IllegalArgumentException("Takvim dosyası çok büyük.");
                connection.setRequestMethod("POST");
                connection.setDoOutput(true);
                connection.setFixedLengthStreamingMode(bytes.length);
                connection.setRequestProperty("Content-Type", "application/json");
                try (OutputStream output = connection.getOutputStream()) { output.write(bytes); }
            }
            int status = connection.getResponseCode();
            try (InputStream input = status == 200 ? connection.getInputStream() : connection.getErrorStream()) {
                if (status != 200 && input == null) {
                    throw new IllegalStateException("Windows eşitleme isteğini kabul etmedi.");
                }
                JSONObject reply = new JSONObject(CalendarStore.readText(input, CalendarStore.MAX_BYTES + 1024));
                if (status != 200) throw new IllegalStateException(reply.optString("error", "Eşitleme başarısız."));
                return reply;
            }
        } catch (java.net.SocketTimeoutException | java.net.ConnectException error) {
            throw new IllegalStateException("Windows’a ulaşılamadı. Aynı ağa bağlı olduğunu ve Windows uygulamasının açık olduğunu kontrol et.", error);
        } finally {
            connection.disconnect();
        }
    }
}
