package app.zimbro.shop;

/**
 * Items for tokens. Names live in the frontend (i18n). Requirements keep progression slow:
 * a minimum rank index (one rank every 10 levels; -1 = none) or an achievement tier.
 */
public enum ShopItem {
    // titles
    TITLE_FIRST_UP(Kind.TITLE, 150, -1, null, 0),
    TITLE_DAWN_SENTINEL(Kind.TITLE, 400, 3, null, 0),
    TITLE_CONSTANT(Kind.TITLE, 600, -1, null, 0),
    TITLE_TIRELESS_LEARNER(Kind.TITLE, 150, -1, null, 0),
    TITLE_BILINGUAL(Kind.TITLE, 400, -1, null, 0),
    TITLE_SHARP_MIND(Kind.TITLE, 600, 6, null, 0),
    TITLE_CLOSED_GUARD(Kind.TITLE, 200, -1, null, 0),
    TITLE_IRON_DISCIPLINE(Kind.TITLE, 600, 3, null, 0),
    TITLE_BLACK_BELT_IN_PROGRESS(Kind.TITLE, 900, -1, "BELT", 1),
    TITLE_BUILDER(Kind.TITLE, 150, -1, null, 0),
    TITLE_SYSTEMS_ARCHITECT(Kind.TITLE, 600, 6, null, 0),
    TITLE_CODE_FORGER(Kind.TITLE, 900, 7, null, 0),
    TITLE_FUTURE_HUSBAND(Kind.TITLE, 400, -1, null, 0),
    TITLE_FUTURE_FATHER(Kind.TITLE, 400, -1, null, 0),
    TITLE_PILLAR_OF_HOME(Kind.TITLE, 1200, 8, null, 0),
    TITLE_STRONG_IN_EVERY_WAY(Kind.TITLE, 1500, 9, null, 0),
    TITLE_TOWARD_SAINTHOOD(Kind.TITLE, 800, -1, null, 0),
    TITLE_DISCOBOLUS(Kind.TITLE, 2000, 15, null, 0),
    TITLE_EVERYDAY_ATLAS(Kind.TITLE, 3000, 18, null, 0),
    // avatar frames
    FRAME_BRONZE(Kind.FRAME, 300, -1, null, 0),
    FRAME_SILVER(Kind.FRAME, 700, 3, null, 0),
    FRAME_GOLD(Kind.FRAME, 1500, 7, null, 0),
    FRAME_LAUREL(Kind.FRAME, 1200, -1, null, 0),
    FRAME_MEANDER(Kind.FRAME, 1000, -1, null, 0),
    FRAME_BLACK_BELT(Kind.FRAME, 2500, -1, "BELT", 3),
    // extra accents (the code after ACCENT_ is the settings value, lower case)
    ACCENT_HOPLITE(Kind.ACCENT, 500, -1, null, 0),
    ACCENT_PURPLE(Kind.ACCENT, 800, -1, null, 0),
    ACCENT_OLIVE(Kind.ACCENT, 500, -1, null, 0),
    ACCENT_MARBLE(Kind.ACCENT, 800, -1, null, 0),
    ACCENT_BRONZE(Kind.ACCENT, 1000, -1, null, 0),
    // effects
    EFFECT_CONFETTI(Kind.EFFECT, 800, -1, null, 0),
    EFFECT_LAURELS(Kind.EFFECT, 1500, 6, null, 0);

    public enum Kind { TITLE, FRAME, ACCENT, EFFECT }

    public final Kind kind;
    public final int price;
    public final int minRank;
    public final String achievement;
    public final int achievementTier;

    ShopItem(Kind kind, int price, int minRank, String achievement, int achievementTier) {
        this.kind = kind; this.price = price; this.minRank = minRank; this.achievement = achievement; this.achievementTier = achievementTier;
    }

    /** Settings value of an accent item ("hoplite"), or null for other kinds. */
    public String accentValue() { return kind == Kind.ACCENT ? name().substring("ACCENT_".length()).toLowerCase() : null; }

    public static ShopItem byAccent(String accent) {
        for (ShopItem i : values()) if (accent.equals(i.accentValue())) return i;
        return null;
    }

    public static ShopItem parse(String code) {
        try { return valueOf(code); } catch (IllegalArgumentException | NullPointerException e) { return null; }
    }
}
