package app.zimbro.ai;

/** The text model behind the AI features. One implementation calls Gemini; tests replace it. */
public interface AiModel {
    boolean configured();
    /** @param json true to force a JSON-only answer. Throws {@link AiFailure} on any provider problem. */
    String generate(String system, String prompt, boolean json);

    class AiFailure extends RuntimeException { public AiFailure(String m) { super(m); } }
}
