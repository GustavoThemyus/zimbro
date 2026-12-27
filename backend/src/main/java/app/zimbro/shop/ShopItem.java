package app.zimbro.shop;

/**
 * Items for tokens. Names live in the frontend (i18n). Requirements keep progression slow:
 * a minimum rank index (one rank every 10 levels; -1 = none) or an achievement tier.
 */
public enum ShopItem {
    // titles
    TITLE_FIRST_UP(Kind.TITLE, Rarity.COMMON, -1, null, 0),
    TITLE_DAWN_SENTINEL(Kind.TITLE, Rarity.RARE, 3, null, 0),
    TITLE_CONSTANT(Kind.TITLE, Rarity.RARE, -1, null, 0),
    TITLE_TIRELESS_LEARNER(Kind.TITLE, Rarity.COMMON, -1, null, 0),
    TITLE_BILINGUAL(Kind.TITLE, Rarity.RARE, -1, null, 0),
    TITLE_SHARP_MIND(Kind.TITLE, Rarity.RARE, 6, null, 0),
    TITLE_CLOSED_GUARD(Kind.TITLE, Rarity.COMMON, -1, null, 0),
    TITLE_IRON_DISCIPLINE(Kind.TITLE, Rarity.RARE, 3, null, 0),
    TITLE_BLACK_BELT_IN_PROGRESS(Kind.TITLE, Rarity.EPIC, -1, "BELT", 1),
    TITLE_BUILDER(Kind.TITLE, Rarity.COMMON, -1, null, 0),
    TITLE_SYSTEMS_ARCHITECT(Kind.TITLE, Rarity.RARE, 6, null, 0),
    TITLE_CODE_FORGER(Kind.TITLE, Rarity.EPIC, 7, null, 0),
    TITLE_FUTURE_HUSBAND(Kind.TITLE, Rarity.RARE, -1, null, 0),
    TITLE_FUTURE_FATHER(Kind.TITLE, Rarity.RARE, -1, null, 0),
    TITLE_PILLAR_OF_HOME(Kind.TITLE, Rarity.EPIC, 8, null, 0),
    TITLE_STRONG_IN_EVERY_WAY(Kind.TITLE, Rarity.EPIC, 9, null, 0),
    TITLE_TOWARD_SAINTHOOD(Kind.TITLE, Rarity.RARE, -1, null, 0),
    TITLE_DISCOBOLUS(Kind.TITLE, Rarity.LEGENDARY, 15, null, 0),
    TITLE_EVERYDAY_ATLAS(Kind.TITLE, Rarity.LEGENDARY, 18, null, 0),
    // avatar frames
    FRAME_BRONZE(Kind.FRAME, Rarity.COMMON, -1, null, 0),
    FRAME_SILVER(Kind.FRAME, Rarity.RARE, 3, null, 0),
    FRAME_GOLD(Kind.FRAME, Rarity.EPIC, 7, null, 0),
    FRAME_LAUREL(Kind.FRAME, Rarity.EPIC, -1, null, 0),
    FRAME_MEANDER(Kind.FRAME, Rarity.EPIC, -1, null, 0),
    FRAME_BLACK_BELT(Kind.FRAME, Rarity.LEGENDARY, -1, "BELT", 3),
    // extra accents (the code after ACCENT_ is the settings value, lower case)
    ACCENT_HOPLITE(Kind.ACCENT, Rarity.RARE, -1, null, 0),
    ACCENT_PURPLE(Kind.ACCENT, Rarity.RARE, -1, null, 0),
    ACCENT_OLIVE(Kind.ACCENT, Rarity.RARE, -1, null, 0),
    ACCENT_MARBLE(Kind.ACCENT, Rarity.RARE, -1, null, 0),
    ACCENT_BRONZE(Kind.ACCENT, Rarity.EPIC, -1, null, 0),
    ACCENT_POMPEII(Kind.ACCENT, Rarity.RARE, -1, null, 0),
    ACCENT_PATINA(Kind.ACCENT, Rarity.RARE, -1, null, 0),
    // effects
    EFFECT_CONFETTI(Kind.EFFECT, Rarity.RARE, -1, null, 0),
    EFFECT_LAURELS(Kind.EFFECT, Rarity.EPIC, 6, null, 0),
    // line-art backgrounds, one per work area; the person's own area is free (see Look), the classic one is cheap
    BG_CLASSIC(Kind.BACKGROUND, Rarity.COMMON, -1, null, 0),
    BG_TECH(Kind.BACKGROUND, Rarity.RARE, -1, null, 0),
    BG_HEALTH(Kind.BACKGROUND, Rarity.RARE, -1, null, 0),
    BG_LAW(Kind.BACKGROUND, Rarity.RARE, -1, null, 0),
    BG_EDUCATION(Kind.BACKGROUND, Rarity.RARE, -1, null, 0),
    BG_ENGINEERING(Kind.BACKGROUND, Rarity.RARE, -1, null, 0),
    BG_FINANCE(Kind.BACKGROUND, Rarity.RARE, -1, null, 0),
    BG_BUSINESS(Kind.BACKGROUND, Rarity.RARE, -1, null, 0),
    BG_ARTS(Kind.BACKGROUND, Rarity.RARE, -1, null, 0),
    BG_SCIENCE(Kind.BACKGROUND, Rarity.RARE, -1, null, 0),
    BG_AGRO(Kind.BACKGROUND, Rarity.RARE, -1, null, 0),
    BG_SECURITY(Kind.BACKGROUND, Rarity.RARE, -1, null, 0),
    BG_SERVICES(Kind.BACKGROUND, Rarity.RARE, -1, null, 0),
    BG_COMMUNICATION(Kind.BACKGROUND, Rarity.RARE, -1, null, 0),
    BG_SPORTS(Kind.BACKGROUND, Rarity.RARE, -1, null, 0),
    BG_FAITH(Kind.BACKGROUND, Rarity.RARE, -1, null, 0),
    BG_STUDENT(Kind.BACKGROUND, Rarity.RARE, -1, null, 0),
    BG_ATLAS(Kind.BACKGROUND, Rarity.EPIC, -1, null, 0),
    BG_DISCOBOLUS(Kind.BACKGROUND, Rarity.EPIC, -1, null, 0),
    BG_CREATION(Kind.BACKGROUND, Rarity.EPIC, -1, null, 0),
    // palettes: new canvas and surfaces, light and dark, keeping the chosen accent
    PALETTE_STONE(Kind.PALETTE, Rarity.RARE, -1, null, 0),
    PALETTE_PARCHMENT(Kind.PALETTE, Rarity.RARE, -1, null, 0),
    PALETTE_FOREST(Kind.PALETTE, Rarity.EPIC, -1, null, 0),
    PALETTE_DEEP_SEA(Kind.PALETTE, Rarity.EPIC, -1, null, 0),
    PALETTE_SIENNA(Kind.PALETTE, Rarity.RARE, -1, null, 0),
    PALETTE_AMETHYST(Kind.PALETTE, Rarity.EPIC, -1, null, 0),
    PALETTE_PORPHYRY(Kind.PALETTE, Rarity.LEGENDARY, 8, null, 0);

    public enum Kind { TITLE, FRAME, ACCENT, EFFECT, BACKGROUND, PALETTE }
    /** Each item has a rarity; the legendary ones also ask for a rank or an achievement. */
    public enum Rarity { COMMON, RARE, EPIC, LEGENDARY }
    public Rarity rarity() { return rarity; }

    /** The rarity sets the price: one price per kind and rarity. */
    static int priceOf(Kind kind, Rarity rarity) {
        return switch (kind) {
            case TITLE -> switch (rarity) { case COMMON -> 270; case RARE -> 420; case EPIC -> 1020; case LEGENDARY -> 2090; };
            case FRAME -> switch (rarity) { case COMMON -> 230; case RARE -> 820; case EPIC -> 1090; case LEGENDARY -> 3070; };
            case ACCENT -> switch (rarity) { case COMMON -> 230; case RARE -> 430; case EPIC -> 830; case LEGENDARY -> 1690; };
            case EFFECT -> switch (rarity) { case COMMON -> 420; case RARE -> 890; case EPIC -> 1670; case LEGENDARY -> 2970; };
            case BACKGROUND -> switch (rarity) { case COMMON -> 220; case RARE -> 670; case EPIC -> 1230; case LEGENDARY -> 2490; };
            case PALETTE -> switch (rarity) { case COMMON -> 270; case RARE -> 470; case EPIC -> 920; case LEGENDARY -> 2490; };
        };
    }
    /** Work areas; each but OTHER frees its own background. */
    public static final java.util.List<String> AREAS = java.util.List.of("TECH", "HEALTH", "LAW", "EDUCATION", "ENGINEERING", "FINANCE", "BUSINESS",
        "ARTS", "SCIENCE", "AGRO", "SECURITY", "SERVICES", "COMMUNICATION", "SPORTS", "FAITH", "STUDENT", "OTHER");
    /** The background a work area gets for free: its own, or the classic one for OTHER. */
    public static ShopItem freeBackground(String area) {
        if (area == null) return null;
        return "OTHER".equals(area) ? BG_CLASSIC : parse("BG_" + area);
    }

    public final Kind kind;
    public final Rarity rarity;
    public final int price;
    public final int minRank;
    public final String achievement;
    public final int achievementTier;

    ShopItem(Kind kind, Rarity rarity, int minRank, String achievement, int achievementTier) {
        this.kind = kind; this.rarity = rarity; this.price = priceOf(kind, rarity); this.minRank = minRank; this.achievement = achievement; this.achievementTier = achievementTier;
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
