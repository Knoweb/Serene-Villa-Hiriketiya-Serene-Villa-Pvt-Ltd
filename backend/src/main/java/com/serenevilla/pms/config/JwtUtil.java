package com.serenevilla.pms.config;

import org.springframework.stereotype.Component;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.Map;

@Component
public class JwtUtil {

    private static final String SECRET = "SereneVillaPMS_SecretKey_2026_Hiriketiya_Secure_HMAC256";
    private static final long EXPIRATION_MS = 1000L * 60 * 60 * 24 * 7; // 7 days

    public String generateToken(String username, String role) {
        long now = System.currentTimeMillis();
        long exp = now + EXPIRATION_MS;
        String header = base64Url("{\"alg\":\"HS256\",\"typ\":\"JWT\"}");
        String payload = base64Url(String.format("{\"sub\":\"%s\",\"role\":\"%s\",\"iat\":%d,\"exp\":%d}",
                escapeJson(username), escapeJson(role), now, exp));
        String signature = sign(header + "." + payload);
        return header + "." + payload + "." + signature;
    }

    public Map<String, String> validateAndExtract(String token) {
        if (token == null || token.trim().isEmpty()) return null;
        String[] parts = token.split("\\.");
        if (parts.length != 3) return null;
        String expectedSig = sign(parts[0] + "." + parts[1]);
        if (!expectedSig.equals(parts[2])) return null;

        String payloadJson = new String(Base64.getUrlDecoder().decode(parts[1]), StandardCharsets.UTF_8);
        String sub = extractJsonValue(payloadJson, "sub");
        String role = extractJsonValue(payloadJson, "role");
        String expStr = extractJsonNumber(payloadJson, "exp");
        if (sub == null || role == null || expStr == null) return null;
        long exp = Long.parseLong(expStr);
        if (System.currentTimeMillis() > exp) return null;

        return Map.of("username", sub, "role", role);
    }

    private String sign(String data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(SECRET.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] raw = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
            return Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
        } catch (Exception e) {
            throw new RuntimeException("JWT signing failed", e);
        }
    }

    private String base64Url(String str) {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(str.getBytes(StandardCharsets.UTF_8));
    }

    private String escapeJson(String s) {
        return s == null ? "" : s.replace("\\", "\\\\").replace("\"", "\\\"");
    }

    private String extractJsonValue(String json, String key) {
        String search = "\"" + key + "\":\"";
        int start = json.indexOf(search);
        if (start == -1) return null;
        start += search.length();
        int end = json.indexOf("\"", start);
        return end == -1 ? null : json.substring(start, end);
    }

    private String extractJsonNumber(String json, String key) {
        String search = "\"" + key + "\":";
        int start = json.indexOf(search);
        if (start == -1) return null;
        start += search.length();
        int end = start;
        while (end < json.length() && Character.isDigit(json.charAt(end))) {
            end++;
        }
        return end > start ? json.substring(start, end) : null;
    }
}
