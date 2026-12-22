package app.zimbro.ai;

import java.time.Duration;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

@Service
public class GeminiModel implements AiModel {
    private static final Logger log = LoggerFactory.getLogger(GeminiModel.class);
    private final String key, model;
    private final RestClient http;

    public GeminiModel(@Value("${zimbro.ai.gemini-key:}") String key, @Value("${zimbro.ai.model:gemini-2.5-flash}") String model) {
        this.key = key == null ? "" : key.trim(); this.model = model;
        var f = new SimpleClientHttpRequestFactory();
        f.setConnectTimeout((int) Duration.ofSeconds(5).toMillis());
        f.setReadTimeout((int) Duration.ofSeconds(25).toMillis());
        this.http = RestClient.builder().requestFactory(f).build();
    }

    @Override public boolean configured() { return !key.isEmpty(); }

    @Override
    public String generate(String system, String prompt, boolean json) {
        if (!configured()) throw new AiFailure("not configured");
        Map<String, Object> gen = json ? Map.of("temperature", 0.2, "maxOutputTokens", 900, "responseMimeType", "application/json")
                                       : Map.of("temperature", 0.5, "maxOutputTokens", 700);
        Map<String, Object> body = Map.of(
            "systemInstruction", Map.of("parts", List.of(Map.of("text", system))),
            "contents", List.of(Map.of("role", "user", "parts", List.of(Map.of("text", prompt)))),
            "generationConfig", gen);
        try {
            Map<?, ?> res = http.post().uri("https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent")
                .header("x-goog-api-key", key).header("Content-Type", "application/json").body(body).retrieve().body(Map.class);
            var cand = (List<?>) res.get("candidates");
            var content = (Map<?, ?>) ((Map<?, ?>) cand.get(0)).get("content");
            var parts = (List<?>) content.get("parts");
            StringBuilder sb = new StringBuilder();
            for (Object p : parts) { Object t = ((Map<?, ?>) p).get("text"); if (t != null) sb.append(t); }
            if (sb.isEmpty()) throw new AiFailure("empty answer");
            return sb.toString().trim();
        } catch (AiFailure e) { throw e;
        } catch (Exception e) {
            // never log the prompt or the key: only the kind of failure
            log.warn("Gemini call failed: {}", e.getClass().getSimpleName());
            throw new AiFailure("provider error");
        }
    }
}
