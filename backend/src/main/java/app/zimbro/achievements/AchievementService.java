package app.zimbro.achievements;

import app.zimbro.gamification.GamificationService;
import app.zimbro.gamification.Module;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AchievementService {
    private static final long THROTTLE_MS = 30_000;
    private final JdbcTemplate jdbc;
    private final AchievementMetrics metrics;
    private final GamificationService gamification;
    private final Map<UUID, Long> lastRun = new ConcurrentHashMap<>();

    public AchievementService(JdbcTemplate jdbc, AchievementMetrics metrics, GamificationService gamification) {
        this.jdbc = jdbc; this.metrics = metrics; this.gamification = gamification;
    }

    /** Evaluates at most once every 30 s per user (the home screen asks often). */
    public void evaluateThrottled(UUID userId) {
        long now = System.currentTimeMillis();
        Long last = lastRun.get(userId);
        if (last != null && now - last < THROTTLE_MS) return;
        lastRun.put(userId, now);
        evaluate(userId);
    }

    /** Next evaluation runs right away (after closing the day, for instance). */
    public void invalidate(UUID userId) { lastRun.remove(userId); }

    /** Records every newly reached tier and pays its reward once. Returns the new tiers. */
    @Transactional
    public List<Unlocked> evaluate(UUID userId) {
        var profile = gamification.ensure(userId);
        Map<String, Long> values = metrics.read(userId, profile);
        Map<String, Integer> have = have(userId);
        List<Unlocked> out = new ArrayList<>();
        for (Achievement a : Achievement.values()) {
            int reached = a.tierFor(values.getOrDefault(a.metric, 0L));
            for (int t = have.getOrDefault(a.name(), 0) + 1; t <= reached; t++) {
                int inserted = jdbc.update("insert into user_achievements (user_id, code, tier) values (?,?,?) on conflict do nothing", userId, a.name(), t);
                if (inserted == 0) continue; // another request got there first: never pay twice
                Module m = a.module;
                int medal = a.medal(t); // the last tier always pays and reads as gold
                gamification.award(userId, m, Achievement.tokens(medal), Achievement.xp(medal), "achievement:" + a.name() + ":" + medal, LocalDate.now());
                out.add(new Unlocked(a.name(), t, medal));
            }
        }
        return out;
    }

    private Map<String, Integer> have(UUID userId) {
        Map<String, Integer> m = new HashMap<>();
        jdbc.query("select code, max(tier) from user_achievements where user_id = ? group by code", rs -> { m.put(rs.getString(1), rs.getInt(2)); }, userId);
        return m;
    }

    @Transactional
    public List<Item> list(UUID userId) {
        evaluate(userId);
        lastRun.put(userId, System.currentTimeMillis());
        var profile = gamification.ensure(userId);
        Map<String, Long> values = metrics.read(userId, profile);
        Map<String, Map<Integer, Instant>> when = new HashMap<>();
        jdbc.query("select code, tier, unlocked_at from user_achievements where user_id = ?", rs -> {
            when.computeIfAbsent(rs.getString(1), k -> new HashMap<>()).put(rs.getInt(2), rs.getTimestamp(3).toInstant());
        }, userId);
        List<Item> items = new ArrayList<>();
        for (Achievement a : Achievement.values()) {
            var w = when.getOrDefault(a.name(), Map.of());
            int tier = w.keySet().stream().mapToInt(Integer::intValue).max().orElse(0);
            items.add(new Item(a.name(), a.module.name(), tier, values.getOrDefault(a.metric, 0L), a.thresholds(),
                    new String[] { str(w.get(1)), str(w.get(2)), str(w.get(3)) }));
        }
        return items;
    }

    private static String str(Instant i) { return i == null ? null : i.toString(); }

    /**
     * After something was undone (habit unchecked, task reopened): tiers unlocked in the last two days whose metric
     * fell back below their threshold are removed and their reward taken back. Older tiers stay: they were earned.
     */
    @Transactional
    public GamificationService.AwardResult revokeLost(UUID userId, LocalDate today) {
        invalidate(userId);
        var profile = gamification.ensure(userId);
        Map<String, Long> values = metrics.read(userId, profile);
        int tokens = 0, xp = 0;
        var recent = jdbc.query("select code, tier from user_achievements where user_id = ? and unlocked_at > now() - interval '2 days' order by tier desc",
            (rs, i) -> new Object[] { rs.getString(1), rs.getInt(2) }, userId);
        for (Object[] r : recent) {
            Achievement a;
            try { a = Achievement.valueOf((String) r[0]); } catch (IllegalArgumentException e) { continue; }
            int tier = (Integer) r[1];
            if (a.tierFor(values.getOrDefault(a.metric, 0L)) >= tier) continue;
            if (jdbc.update("delete from user_achievements where user_id = ? and code = ? and tier = ?", userId, a.name(), tier) == 0) continue;
            var back = gamification.revokeByReason(userId, "achievement:" + a.name() + ":" + a.medal(tier), today);
            tokens += back.tokens(); xp += back.xp();
        }
        return new GamificationService.AwardResult(tokens, xp);
    }

    /** Unseen tiers, oldest first, for the celebration toast. */
    public List<Unlocked> unseen(UUID userId) {
        return jdbc.query("select code, tier from user_achievements where user_id = ? and not seen order by unlocked_at, tier",
                (rs, i) -> { String code = rs.getString(1); int t = rs.getInt(2); return new Unlocked(code, t, medalOf(code, t)); }, userId);
    }

    @Transactional
    public void markSeen(UUID userId) { jdbc.update("update user_achievements set seen = true where user_id = ? and not seen", userId); }

    /** Highest tier of one achievement (used by shop requirements). */
    public int tierOf(UUID userId, String code) {
        Integer t = jdbc.queryForObject("select coalesce(max(tier), 0) from user_achievements where user_id = ? and code = ?", Integer.class, userId, code);
        return t == null ? 0 : t;
    }

    private static int medalOf(String code, int tier) {
        try { return Achievement.valueOf(code).medal(tier); } catch (IllegalArgumentException e) { return tier; }
    }

    /** tier counts from 1 up to the achievement's own number of tiers; medal is the same tier on the bronze(1)..gold(3) scale. */
    public record Unlocked(String code, int tier, int medal) {}
    public record Item(String code, String module, int tier, long value, long[] thresholds, String[] unlockedAt) {}
}
