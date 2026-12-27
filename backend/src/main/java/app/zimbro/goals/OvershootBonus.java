package app.zimbro.goals;

import app.zimbro.gamification.GamificationService;
import app.zimbro.gamification.Module;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * Going past a goal pays a bonus in proportion to how far past it is: 20% over the target pays 20% of the goal's
 * completion reward again, up to double (100% over). It keeps adding up only until the deadline the user set; after
 * that the bonus stays as it was. Goals without a deadline have no bonus. Dropping back takes back the difference.
 */
@Component
public class OvershootBonus {
    public static final String LIFE = "LIFE", FINANCE = "FINANCE";
    private final JdbcTemplate jdbc;
    private final GamificationService gamification;

    public OvershootBonus(JdbcTemplate jdbc, GamificationService gamification) { this.jdbc = jdbc; this.gamification = gamification; }

    public record Paid(int tokens, int xp) {}

    /** 0…1: how far past the target (capped at 1 = double the target). */
    public static double over(BigDecimal current, BigDecimal target) {
        if (current == null || target == null || target.signum() <= 0 || current.compareTo(target) <= 0) return 0;
        return Math.min(1, current.subtract(target).divide(target, 6, RoundingMode.HALF_UP).doubleValue());
    }

    /** Base tokens and XP due for a given overshoot. */
    public static int[] due(BigDecimal current, BigDecimal target, int baseTokens, int baseXp) {
        double o = over(current, target);
        return new int[] { (int) Math.floor(baseTokens * o), (int) Math.floor(baseXp * o) };
    }

    /** Still adding up: a deadline is set and today is not past it. */
    public static boolean open(LocalDate deadline, LocalDate today) { return deadline != null && !today.isAfter(deadline); }

    /** Brings what was paid in line with the goal now; returns what changed (negative when taken back). */
    public Paid settle(UUID userId, String kind, UUID goalId, BigDecimal current, BigDecimal target, LocalDate deadline, LocalDate today,
                       Module module, int baseTokens, int baseXp, String reason) {
        if (!open(deadline, today)) return new Paid(0, 0);
        int[] want = due(current, target, baseTokens, baseXp);
        var row = jdbc.query("select base_tokens, base_xp, tokens, xp from goal_overshoot where goal_kind = ? and goal_id = ?",
            (rs, i) -> new int[] { rs.getInt(1), rs.getInt(2), rs.getInt(3), rs.getInt(4) }, kind, goalId);
        int[] had = row.isEmpty() ? new int[4] : row.get(0);
        if (want[0] == had[0] && want[1] == had[1]) return new Paid(0, 0);
        int dTokens = 0, dXp = 0, tokens = had[2], xp = had[3];
        if (want[0] >= had[0] && want[1] >= had[1]) {
            var a = gamification.award(userId, module, want[0] - had[0], want[1] - had[1], reason, today);
            dTokens = a.tokens(); dXp = a.xp(); tokens += a.tokens(); xp += a.xp();
        } else {
            // fell back: give back everything paid, then pay what the goal is worth now
            var r = gamification.revoke(userId, module, had[2], had[3], reason, today);
            var a = gamification.award(userId, module, want[0], want[1], reason, today);
            dTokens = r.tokens() + a.tokens(); dXp = r.xp() + a.xp(); tokens = a.tokens(); xp = a.xp();
        }
        jdbc.update("""
            insert into goal_overshoot (user_id, goal_kind, goal_id, base_tokens, base_xp, tokens, xp) values (?,?,?,?,?,?,?)
            on conflict (goal_kind, goal_id) do update set base_tokens = excluded.base_tokens, base_xp = excluded.base_xp, tokens = excluded.tokens, xp = excluded.xp""",
            userId, kind, goalId, want[0], want[1], tokens, xp);
        return new Paid(dTokens, dXp);
    }

    /** What each of the user's goals of a kind has paid so far. */
    public Map<UUID, Paid> paid(UUID userId, String kind) {
        Map<UUID, Paid> m = new HashMap<>();
        jdbc.query("select goal_id, tokens, xp from goal_overshoot where user_id = ? and goal_kind = ?",
            rs -> { m.put((UUID) rs.getObject(1), new Paid(rs.getInt(2), rs.getInt(3))); }, userId, kind);
        return m;
    }
}
