package app.zimbro.reading;

import app.zimbro.config.ApiException;
import app.zimbro.routine.RoutineService;
import app.zimbro.routine.RoutineService.Reward;
import java.sql.Date;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Rotina > Leitura: the person's books (their own, or one from the ready library, whose texts live in the app).
 * Each chapter read pays a little (pages in blocks of 20 a day), up to a daily cap; finishing a book pays a bonus.
 * Taking progress back takes back what it paid, so marking and unmarking never earns twice.
 */
@Service
public class ReadingService {
    private final JdbcTemplate jdbc;
    private final RoutineService routine;
    public ReadingService(JdbcTemplate jdbc, RoutineService routine) { this.jdbc = jdbc; this.routine = routine; }

    static final int MAX_BOOKS = 200;
    static final String CAP = "reading:u:%";

    public record Input(String title, String author, String unit, Integer total, String libraryKey) {}
    /** read: chapter numbers ticked; readToday: chapters ticked today, or pages read today for a page book. */
    public record Book(UUID id, String title, String author, String unit, int total, int page, String libraryKey, String finishedOn,
                       List<Integer> read, int readToday, int done, int pct) {}
    public record Shelf(String today, List<Book> books) {}
    public record Change(Book book, Reward reward, boolean finished) {}

    /* ---------------- reading ---------------- */
    @Transactional(readOnly = true)
    public Shelf list(UUID userId, Instant now) {
        LocalDate today = routine.today(userId, now);
        return new Shelf(today.toString(), load(userId, null, today));
    }

    private List<Book> load(UUID userId, UUID only, LocalDate today) {
        Map<UUID, List<Integer>> read = new HashMap<>();
        Map<UUID, Integer> todayCount = new HashMap<>();
        jdbc.query("select c.book_id, c.n, c.read_on from book_chapters c join books b on b.id = c.book_id where b.user_id = ? order by c.n", rs -> {
            UUID id = rs.getObject(1, UUID.class);
            read.computeIfAbsent(id, k -> new ArrayList<>()).add(rs.getInt(2));
            if (rs.getDate(3).toLocalDate().equals(today)) todayCount.merge(id, 1, Integer::sum);
        }, userId);
        jdbc.query("select l.book_id, l.pages from book_page_logs l join books b on b.id = l.book_id where b.user_id = ? and l.day = ?",
            rs -> { todayCount.put(rs.getObject(1, UUID.class), rs.getInt(2)); }, userId, Date.valueOf(today));
        String sql = "select * from books where user_id = ?" + (only != null ? " and id = ?" : "") + " order by finished_on nulls first, position, created_at";
        Object[] args = only != null ? new Object[] { userId, only } : new Object[] { userId };
        return jdbc.query(sql, (rs, i) -> {
            UUID id = rs.getObject("id", UUID.class);
            String unit = rs.getString("unit");
            int total = rs.getInt("total"), page = rs.getInt("page");
            List<Integer> r = read.getOrDefault(id, List.of());
            int done = "CHAPTER".equals(unit) ? r.size() : Math.min(page, total);
            Date fin = rs.getDate("finished_on");
            return new Book(id, rs.getString("title"), rs.getString("author"), unit, total, page, rs.getString("library_key"),
                fin == null ? null : fin.toLocalDate().toString(), r, todayCount.getOrDefault(id, 0), done, (int) Math.floor(done * 100.0 / total));
        }, args);
    }
    private Book one(UUID userId, UUID id, LocalDate today) { return load(userId, id, today).get(0); }

    /* ---------------- editing ---------------- */
    private Input valid(Input in) {
        if (in == null || in.title() == null || in.title().isBlank() || in.title().trim().length() > 160) throw ApiException.badRequest("validation", "Invalid title");
        if (in.author() != null && in.author().trim().length() > 120) throw ApiException.badRequest("validation", "Author too long");
        if (!"CHAPTER".equals(in.unit()) && !"PAGE".equals(in.unit())) throw ApiException.badRequest("validation", "Invalid unit");
        int max = "CHAPTER".equals(in.unit()) ? 2000 : 20000;
        if (in.total() == null || in.total() < 1 || in.total() > max) throw ApiException.badRequest("validation", "Invalid total");
        String key = in.libraryKey() == null || in.libraryKey().isBlank() ? null : in.libraryKey().trim();
        if (key != null && (!key.matches("[a-z0-9-]{2,40}") || !"CHAPTER".equals(in.unit()))) throw ApiException.badRequest("validation", "Invalid library book");
        return new Input(in.title().trim(), in.author() == null ? "" : in.author().trim(), in.unit(), in.total(), key);
    }
    private void owns(UUID userId, UUID id) {
        Integer n = jdbc.queryForObject("select count(*) from books where id = ? and user_id = ?", Integer.class, id, userId);
        if (n == null || n == 0) throw ApiException.notFound("book", "Book not found");
    }

    @Transactional
    public Book create(UUID userId, Input raw, Instant now) {
        Input in = valid(raw);
        LocalDate today = routine.today(userId, now);
        Integer n = jdbc.queryForObject("select count(*) from books where user_id = ?", Integer.class, userId);
        if (n != null && n >= MAX_BOOKS) throw ApiException.conflict("too_many", "Too many books");
        if (in.libraryKey() != null) {
            List<UUID> had = jdbc.queryForList("select id from books where user_id = ? and library_key = ?", UUID.class, userId, in.libraryKey());
            if (!had.isEmpty()) return one(userId, had.get(0), today);   // starting a library book twice keeps one
        }
        UUID id = jdbc.queryForObject("insert into books (user_id, title, author, unit, total, library_key, position) values (?,?,?,?,?,?,"
                + "(select coalesce(max(position), 0) + 1 from books where user_id = ?)) returning id",
            UUID.class, userId, in.title(), in.author(), in.unit(), in.total(), in.libraryKey(), userId);
        return one(userId, id, today);
    }

    /** A library book keeps its unit, size and key; an own book may change them (progress beyond the new size is dropped). */
    @Transactional
    public Change update(UUID userId, UUID id, Input raw, Instant now) {
        owns(userId, id);
        LocalDate today = routine.today(userId, now);
        String lib = jdbc.queryForObject("select library_key from books where id = ?", String.class, id);
        Input in = valid(lib == null ? new Input(raw.title(), raw.author(), raw.unit(), raw.total(), null)
            : new Input(raw.title(), raw.author(), "CHAPTER", jdbc.queryForObject("select total from books where id = ?", Integer.class, id), lib));
        String unit = jdbc.queryForObject("select unit from books where id = ?", String.class, id);
        Reward r = new Reward(0, 0);
        if (!unit.equals(in.unit())) {
            // switching chapters <-> pages starts the count again; what the old count paid stays paid
            jdbc.update("delete from book_chapters where book_id = ?", id);
            jdbc.update("delete from book_page_logs where book_id = ?", id);
            jdbc.update("update books set page = 0 where id = ?", id);
        }
        jdbc.update("update books set title = ?, author = ?, unit = ?, total = ? where id = ?", in.title(), in.author(), in.unit(), in.total(), id);
        if ("CHAPTER".equals(in.unit())) {
            for (Integer n : jdbc.queryForList("select n from book_chapters where book_id = ? and n > ?", Integer.class, id, in.total()))
                r = plus(r, routine.revokeKey(userId, chapterKey(id, n), ReadingRules.CHAPTER_TOKENS, ReadingRules.CHAPTER_XP, "routine.chapter", today));
            jdbc.update("delete from book_chapters where book_id = ? and n > ?", id, in.total());
        } else jdbc.update("update books set page = least(page, ?) where id = ?", in.total(), id);
        var f = settleFinish(userId, id, today);
        return new Change(one(userId, id, today), plus(r, f.reward()), f.finished());
    }

    @Transactional
    public void delete(UUID userId, UUID id) {
        owns(userId, id);
        jdbc.update("delete from books where id = ?", id);   // what it paid stays: deleting a book is not undoing the reading
    }

    /* ---------------- progress ---------------- */
    private static String chapterKey(UUID book, int n) { return "reading:u:ch:" + book + ":" + n; }
    private static String pageKey(UUID book, LocalDate day, int k) { return "reading:u:pg:" + book + ":" + day + ":" + k; }
    private static Reward plus(Reward a, Reward b) { return new Reward(a.tokens() + b.tokens(), a.xp() + b.xp()); }
    private record Finish(Reward reward, boolean finished) {}

    /** Pays the finishing bonus when every chapter (or the last page) is read, and takes it back if that stops being true. */
    private Finish settleFinish(UUID userId, UUID id, LocalDate today) {
        var row = jdbc.queryForMap("select unit, total, page, finished_on from books where id = ?", id);
        int total = (Integer) row.get("total");
        int done = "CHAPTER".equals(row.get("unit"))
            ? jdbc.queryForObject("select count(*) from book_chapters where book_id = ?", Integer.class, id)
            : (Integer) row.get("page");
        boolean complete = done >= total, was = row.get("finished_on") != null;
        String key = "reading:book:" + id;
        if (complete && !was) {
            jdbc.update("update books set finished_on = ? where id = ?", Date.valueOf(today), id);
            return new Finish(routine.rewardOnce(userId, key, today, null, 0, ReadingRules.BOOK_TOKENS, ReadingRules.BOOK_XP, "routine.book", today), true);
        }
        if (!complete && was) {
            jdbc.update("update books set finished_on = null where id = ?", id);
            return new Finish(routine.revokeKey(userId, key, ReadingRules.BOOK_TOKENS, ReadingRules.BOOK_XP, "routine.book", today), false);
        }
        return new Finish(new Reward(0, 0), false);
    }

    /** Ticks or unticks one chapter. A tick pays (within the daily cap); an untick takes back what that chapter paid. */
    @Transactional
    public Change chapter(UUID userId, UUID id, int n, boolean read, Instant now) {
        owns(userId, id);
        LocalDate today = routine.today(userId, now);
        var row = jdbc.queryForMap("select unit, total from books where id = ?", id);
        if (!"CHAPTER".equals(row.get("unit"))) throw ApiException.badRequest("validation", "This book counts pages");
        if (n < 1 || n > (Integer) row.get("total")) throw ApiException.badRequest("validation", "No such chapter");
        Reward r = new Reward(0, 0);
        if (read) {
            if (jdbc.update("insert into book_chapters (book_id, n, read_on) values (?, ?, ?) on conflict do nothing", id, n, Date.valueOf(today)) > 0)
                r = routine.rewardOnce(userId, chapterKey(id, n), today, CAP, ReadingRules.DAILY_CAP, ReadingRules.CHAPTER_TOKENS, ReadingRules.CHAPTER_XP, "routine.chapter", today);
        } else if (jdbc.update("delete from book_chapters where book_id = ? and n = ?", id, n) > 0) {
            r = routine.revokeKey(userId, chapterKey(id, n), ReadingRules.CHAPTER_TOKENS, ReadingRules.CHAPTER_XP, "routine.chapter", today);
        }
        var f = settleFinish(userId, id, today);
        if (!read && r.tokens() <= 0) r = plus(r, routine.undoAchievements(userId, today));
        return new Change(one(userId, id, today), plus(r, f.reward()), f.finished());
    }

    /** Sets the page reached. Pages gained today count for today; every 20 of them pay like a chapter; going back takes back. */
    @Transactional
    public Change page(UUID userId, UUID id, int page, Instant now) {
        owns(userId, id);
        LocalDate today = routine.today(userId, now);
        var row = jdbc.queryForMap("select unit, total, page from books where id = ?", id);
        if (!"PAGE".equals(row.get("unit"))) throw ApiException.badRequest("validation", "This book counts chapters");
        int total = (Integer) row.get("total"), before = (Integer) row.get("page");
        if (page < 0 || page > total) throw ApiException.badRequest("validation", "No such page");
        int delta = page - before;
        jdbc.update("update books set page = ? where id = ?", page, id);
        int todayPages = 0;
        if (delta != 0) {
            jdbc.update("insert into book_page_logs (book_id, day, pages) values (?, ?, greatest(0, ?)) on conflict (book_id, day) do update set pages = greatest(0, book_page_logs.pages + ?)",
                id, Date.valueOf(today), delta, delta);
        }
        todayPages = jdbc.query("select pages from book_page_logs where book_id = ? and day = ?", (rs, i) -> rs.getInt(1), id, Date.valueOf(today)).stream().findFirst().orElse(0);
        // blocks of pages read today that should be paid, against those already paid
        int want = todayPages / ReadingRules.PAGES_PER_UNIT;
        List<String> paid = jdbc.queryForList("select key from routine_reward where user_id = ? and key like ? order by key", String.class, userId, "reading:u:pg:" + id + ":" + today + ":%");
        Reward r = new Reward(0, 0);
        for (int k = paid.size(); k < want; k++)
            r = plus(r, routine.rewardOnce(userId, pageKey(id, today, k), today, CAP, ReadingRules.DAILY_CAP, ReadingRules.CHAPTER_TOKENS, ReadingRules.CHAPTER_XP, "routine.pages", today));
        for (int k = paid.size() - 1; k >= want; k--)
            r = plus(r, routine.revokeKey(userId, pageKey(id, today, k), ReadingRules.CHAPTER_TOKENS, ReadingRules.CHAPTER_XP, "routine.pages", today));
        var f = settleFinish(userId, id, today);
        return new Change(one(userId, id, today), plus(r, f.reward()), f.finished());
    }
}
