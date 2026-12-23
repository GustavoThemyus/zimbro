package app.zimbro.pictures;

import java.util.Set;

/** Rules shared by every goal picture: the ready-made keys the app ships, the size cap and the type check of an upload. */
public final class PictureRules {
    private PictureRules() {}

    /** Ready-made pictures served by the app (frontend/public/goals/&lt;key&gt;.webp); credits in frontend/public/goals/CREDITS.txt. */
    public static final Set<String> READY = Set.of(
        "superacao-1", "superacao-2", "superacao-3", "superacao-4", "superacao-5", "superacao-6", "superacao-7", "superacao-8",
        "jiujitsu-1", "jiujitsu-2", "jiujitsu-3", "jiujitsu-4", "jiujitsu-5", "jiujitsu-6", "jiujitsu-7", "jiujitsu-8",
        "jiujitsu-9", "jiujitsu-10", "saude-1", "saude-2", "saude-3", "saude-4", "saude-5", "saude-6",
        "saude-7", "saude-8", "saude-9", "saude-10", "saude-11", "saude-12", "dinheiro-1", "dinheiro-2",
        "dinheiro-3", "dinheiro-4", "dinheiro-5", "dinheiro-6", "dinheiro-7", "dinheiro-8", "desenvolvimento-1", "desenvolvimento-2",
        "desenvolvimento-3", "desenvolvimento-4", "desenvolvimento-5", "desenvolvimento-6", "desenvolvimento-7", "desenvolvimento-8", "carreira-1", "carreira-2",
        "carreira-3", "carreira-4", "carreira-5", "carreira-6", "estudo-1", "estudo-2", "estudo-3", "estudo-4",
        "estudo-5", "casamento-1", "casamento-2", "casamento-3", "casamento-4", "casamento-5", "casamento-6", "casamento-7",
        "casa-1", "casa-2", "casa-3", "casa-4", "casa-5", "casa-6", "carro-1", "carro-2",
        "carro-3", "carro-4", "carro-5", "carro-6", "carro-7", "carro-8", "classico-1", "classico-2",
        "classico-3", "classico-4", "classico-5", "classico-6", "classico-7", "classico-8", "classico-9", "classico-10",
        "classico-11", "classico-12", "notebook-1", "notebook-2", "notebook-3", "notebook-4", "notebook-5", "notebook-6",
        "viagem-1", "viagem-2", "viagem-3", "viagem-4", "viagem-5", "viagem-6", "igreja-1", "igreja-2",
        "igreja-3", "igreja-4", "igreja-5", "igreja-6");

    public static final int MAX_BYTES = 400 * 1024;

    /** The picture's type from its first bytes, or null when it is not WebP, JPEG or PNG. */
    public static String mime(byte[] b) {
        if (b == null || b.length < 12) return null;
        if ((b[0] & 0xff) == 0xFF && (b[1] & 0xff) == 0xD8 && (b[2] & 0xff) == 0xFF) return "image/jpeg";
        if ((b[0] & 0xff) == 0x89 && b[1] == 'P' && b[2] == 'N' && b[3] == 'G') return "image/png";
        if (b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F' && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P') return "image/webp";
        return null;
    }
}
