package app.zimbro.reading;

/** What reading pays: a little per chapter (or per 20 pages read in a day), with a daily cap, and a bonus for finishing a book. */
public final class ReadingRules {
    private ReadingRules() {}
    public static final int CHAPTER_TOKENS = 2, CHAPTER_XP = 4;
    /** Chapter-sized rewards a day, over all books (pages count in blocks of PAGES_PER_UNIT). */
    public static final int DAILY_CAP = 10;
    public static final int PAGES_PER_UNIT = 20;
    public static final int BOOK_TOKENS = 15, BOOK_XP = 40;
}
