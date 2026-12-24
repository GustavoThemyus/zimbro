package app.zimbro.shop;

/**
 * Items for tokens. Names live in the frontend (i18n). Requirements keep progression slow:
 * a minimum rank index (one rank every 10 levels; -1 = none) or an achievement tier.
 */
public enum ShopItem {
    // titles
    TITLE_FIRST_UP(Kind.TITLE, 200, -1, null, 0),
    TITLE_DAWN_SENTINEL(Kind.TITLE, 400, 3, null, 0),
    TITLE_CONSTANT(Kind.TITLE, 400, -1, null, 0),
    TITLE_TIRELESS_LEARNER(Kind.TITLE, 200, -1, null, 0),
    TITLE_BILINGUAL(Kind.TITLE, 400, -1, null, 0),
    TITLE_SHARP_MIND(Kind.TITLE, 400, 6, null, 0),
    TITLE_CLOSED_GUARD(Kind.TITLE, 200, -1, null, 0),
    TITLE_IRON_DISCIPLINE(Kind.TITLE, 400, 3, null, 0),
    TITLE_BLACK_BELT_IN_PROGRESS(Kind.TITLE, 1000, -1, "BELT", 1),
    TITLE_BUILDER(Kind.TITLE, 200, -1, null, 0),
    TITLE_SYSTEMS_ARCHITECT(Kind.TITLE, 400, 6, null, 0),
    TITLE_CODE_FORGER(Kind.TITLE, 1000, 7, null, 0),
    TITLE_FUTURE_HUSBAND(Kind.TITLE, 400, -1, null, 0),
    TITLE_FUTURE_FATHER(Kind.TITLE, 400, -1, null, 0),
    TITLE_PILLAR_OF_HOME(Kind.TITLE, 1000, 8, null, 0),
    TITLE_STRONG_IN_EVERY_WAY(Kind.TITLE, 1000, 9, null, 0),
    TITLE_TOWARD_SAINTHOOD(Kind.TITLE, 400, -1, null, 0),
    TITLE_DISCOBOLUS(Kind.TITLE, 2000, 15, null, 0),
    TITLE_EVERYDAY_ATLAS(Kind.TITLE, 2000, 18, null, 0),
    // avatar frames
    FRAME_BRONZE(Kind.FRAME, 200, -1, null, 0),
    FRAME_SILVER(Kind.FRAME, 800, 3, null, 0),
    FRAME_GOLD(Kind.FRAME, 1000, 7, null, 0),
    FRAME_LAUREL(Kind.FRAME, 1000, -1, null, 0),
    FRAME_MEANDER(Kind.FRAME, 1000, -1, null, 0),
    FRAME_BLACK_BELT(Kind.FRAME, 3000, -1, "BELT", 3),
    // extra accents (the code after ACCENT_ is the settings value, lower case)
    ACCENT_HOPLITE(Kind.ACCENT, 400, -1, null, 0),
    ACCENT_PURPLE(Kind.ACCENT, 400, -1, null, 0),
    ACCENT_OLIVE(Kind.ACCENT, 400, -1, null, 0),
    ACCENT_MARBLE(Kind.ACCENT, 400, -1, null, 0),
    ACCENT_BRONZE(Kind.ACCENT, 1000, -1, null, 0),
    // effects
    EFFECT_CONFETTI(Kind.EFFECT, 800, -1, null, 0),
    EFFECT_LAURELS(Kind.EFFECT, 1600, 6, null, 0),
    // line-art backgrounds, one per work area; the person's own area is free (see Look), the classic one is cheap
    BG_CLASSIC(Kind.BACKGROUND, 200, -1, null, 0),
    BG_TECH(Kind.BACKGROUND, 600, -1, null, 0),
    BG_HEALTH(Kind.BACKGROUND, 600, -1, null, 0),
    BG_LAW(Kind.BACKGROUND, 600, -1, null, 0),
    BG_EDUCATION(Kind.BACKGROUND, 600, -1, null, 0),
    BG_ENGINEERING(Kind.BACKGROUND, 600, -1, null, 0),
    BG_FINANCE(Kind.BACKGROUND, 600, -1, null, 0),
    BG_BUSINESS(Kind.BACKGROUND, 600, -1, null, 0),
    BG_ARTS(Kind.BACKGROUND, 600, -1, null, 0),
    BG_SCIENCE(Kind.BACKGROUND, 600, -1, null, 0),
    BG_AGRO(Kind.BACKGROUND, 600, -1, null, 0),
    BG_SECURITY(Kind.BACKGROUND, 600, -1, null, 0),
    BG_SERVICES(Kind.BACKGROUND, 600, -1, null, 0),
    BG_COMMUNICATION(Kind.BACKGROUND, 600, -1, null, 0),
    BG_SPORTS(Kind.BACKGROUND, 600, -1, null, 0),
    BG_FAITH(Kind.BACKGROUND, 600, -1, null, 0),
    BG_STUDENT(Kind.BACKGROUND, 600, -1, null, 0),
    BG_ATLAS(Kind.BACKGROUND, 1600, -1, null, 0),
    BG_DISCOBOLUS(Kind.BACKGROUND, 1600, -1, null, 0),
    BG_CREATION(Kind.BACKGROUND, 1600, -1, null, 0),
    // palettes: new canvas and surfaces, light and dark, keeping the chosen accent
    PALETTE_STONE(Kind.PALETTE, 400, -1, null, 0),
    PALETTE_PARCHMENT(Kind.PALETTE, 400, -1, null, 0),
    PALETTE_FOREST(Kind.PALETTE, 1200, -1, null, 0),
    PALETTE_DEEP_SEA(Kind.PALETTE, 1200, -1, null, 0),
    PALETTE_PORPHYRY(Kind.PALETTE, 2400, 8, null, 0);

    public enum Kind { TITLE, FRAME, ACCENT, EFFECT, BACKGROUND, PALETTE }
    /** Rarity follows the price: the dearest (legendary) ones also ask for a rank or an achievement. */
    public enum Rarity { COMMON, RARE, EPIC, LEGENDARY }
    public Rarity rarity() { return price < 400 ? Rarity.COMMON : price < 900 ? Rarity.RARE : price < 2000 ? Rarity.EPIC : Rarity.LEGENDARY; }
    /** Work areas; each but OTHER frees its own background. */
    public static final java.util.List<String> AREAS = java.util.List.of("TECH", "HEALTH", "LAW", "EDUCATION", "ENGINEERING", "FINANCE", "BUSINESS",
        "ARTS", "SCIENCE", "AGRO", "SECURITY", "SERVICES", "COMMUNICATION", "SPORTS", "FAITH", "STUDENT", "OTHER");
    /** The background a work area gets for free: its own, or the classic one for OTHER. */
    public static ShopItem freeBackground(String area) {
        if (area == null) return null;
        return "OTHER".equals(area) ? BG_CLASSIC : parse("BG_" + area);
    }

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
