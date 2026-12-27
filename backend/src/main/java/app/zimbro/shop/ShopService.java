package app.zimbro.shop;

import app.zimbro.achievements.AchievementService;
import app.zimbro.calendar.DayCalendar;
import app.zimbro.config.ApiException;
import app.zimbro.gamification.GamificationMath;
import app.zimbro.gamification.GamificationService;
import java.sql.Date;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ShopService {
    private final JdbcTemplate jdbc;
    private final GamificationService gamification;
    private final AchievementService achievements;

    public ShopService(JdbcTemplate jdbc, GamificationService gamification, AchievementService achievements) {
        this.jdbc = jdbc; this.gamification = gamification; this.achievements = achievements;
    }

    /* ---------------- DTOs ---------------- */
    /** free: the background of the person's own work area (owned without buying). */
    public record ItemDto(String code, String kind, String rarity, int price, boolean owned, boolean free, boolean unlocked, Integer minRank, String achievement, int achievementTier) {}
    public record Look(String area, String background, boolean backgroundOn, String palette) {}
    /** effectsOff: owned effects switched off one by one (`effects` stays as the old all-or-nothing flag for older clients). */
    public record State(long tokens, int rankIndex, String title, String frame, boolean effects, List<String> effectsOff, Look look, List<ItemDto> items) {}
    public record Reward(UUID id, String name, String icon, int price, boolean archived) {}
    public record Redemption(UUID id, String name, int price, String redeemedOn) {}
    public record Rewards(long tokens, List<Reward> rewards, List<Redemption> history) {}

    /* ---------------- items ---------------- */
    private Set<String> owned(UUID u) {
        return new HashSet<>(jdbc.query("select item_code from user_items where user_id = ?", (rs, i) -> rs.getString(1), u));
    }
    private int rank(UUID u) { return GamificationMath.rankIndex(GamificationMath.levelOf(gamification.ensure(u).totalXp()).level()); }

    private boolean unlocked(UUID u, ShopItem i, int rank) {
        if (i.minRank >= 0 && rank < i.minRank) return false;
        return i.achievement == null || achievements.tierOf(u, i.achievement) >= i.achievementTier;
    }

    public boolean owns(UUID u, ShopItem i) {
        if (i.kind == ShopItem.Kind.BACKGROUND && i == ShopItem.freeBackground(area(u))) return true;
        Integer n = jdbc.queryForObject("select count(*) from user_items where user_id = ? and item_code = ?", Integer.class, u, i.name());
        return n != null && n > 0;
    }

    @Transactional
    public State state(UUID u) {
        var p = gamification.ensure(u);
        int rank = rank(u);
        Set<String> mine = owned(u);
        var row = jdbc.queryForMap("select active_title, active_frame, effects_enabled, effects_off, work_area, background, background_on, palette from user_settings where user_id = ?", u);
        ShopItem free = ShopItem.freeBackground((String) row.get("work_area"));
        List<ItemDto> items = Arrays.stream(ShopItem.values()).map(i -> new ItemDto(i.name(), i.kind.name(), i.rarity().name(), i.price,
                mine.contains(i.name()) || i == free, i == free, unlocked(u, i, rank), i.minRank >= 0 ? i.minRank : null, i.achievement, i.achievementTier)).toList();
        Look look = new Look((String) row.get("work_area"), (String) row.get("background"), (Boolean) row.get("background_on"), (String) row.get("palette"));
        return new State(p.getTokens(), rank, (String) row.get("active_title"), (String) row.get("active_frame"), (Boolean) row.get("effects_enabled"), splitCodes((String) row.get("effects_off")), look, items);
    }

    @Transactional
    public State buy(UUID u, String code) {
        ShopItem i = ShopItem.parse(code);
        if (i == null) throw ApiException.notFound("item", "Unknown item");
        if (owns(u, i)) throw ApiException.conflict("owned", "Already owned");
        if (!unlocked(u, i, rank(u))) throw ApiException.conflict("locked", "Requirement not met");
        gamification.spend(u, i.price, "shop:" + i.name(), today(u));
        jdbc.update("insert into user_items (user_id, item_code, price) values (?,?,?)", u, i.name(), i.price);
        // a first title or frame is put on straight away
        if (i.kind == ShopItem.Kind.TITLE) jdbc.update("update user_settings set active_title = ? where user_id = ? and active_title is null", i.name(), u);
        if (i.kind == ShopItem.Kind.FRAME) jdbc.update("update user_settings set active_frame = ? where user_id = ? and active_frame is null", i.name(), u);
        return state(u);
    }

    /** Null clears the slot. Only owned items can be worn. */
    @Transactional
    public State equip(UUID u, String title, String frame, boolean effects) { return equip(u, title, frame, effects, null); }

    /** effectsOff null keeps the current list; otherwise every code must be an effect. */
    @Transactional
    public State equip(UUID u, String title, String frame, boolean effects, List<String> effectsOff) {
        jdbc.update("update user_settings set active_title = ?, active_frame = ?, effects_enabled = ? where user_id = ?",
                check(u, title, ShopItem.Kind.TITLE), check(u, frame, ShopItem.Kind.FRAME), effects, u);
        if (effectsOff != null) {
            for (String c : effectsOff) {
                ShopItem i = ShopItem.parse(c);
                if (i == null || i.kind != ShopItem.Kind.EFFECT) throw ApiException.badRequest("item", "Not an effect: " + c);
            }
            jdbc.update("update user_settings set effects_off = ? where user_id = ?", String.join(",", new TreeSet<>(effectsOff)), u);
        }
        return state(u);
    }

    private static List<String> splitCodes(String s) { return s == null || s.isBlank() ? List.of() : List.of(s.split(",")); }

    private String area(UUID u) {
        List<String> r = jdbc.query("select work_area from user_settings where user_id = ?", (rs, i) -> rs.getString(1), u);
        return r.isEmpty() ? null : r.get(0);   // the column itself may be null
    }

    /**
     * Work area, background (owned, or the area's free one), whether it shows, and palette (owned). Null clears.
     * Choosing an area for the first time also puts its background on, if none was chosen yet.
     */
    @Transactional
    public State look(UUID u, String area, String background, boolean backgroundOn, String palette) {
        if (area != null && !ShopItem.AREAS.contains(area)) throw ApiException.badRequest("validation", "Invalid area");
        String before = area(u);
        jdbc.update("update user_settings set work_area = ? where user_id = ?", area, u);
        // the old area's free background, not bought, gives way to the new area's
        ShopItem asked = background == null ? null : ShopItem.parse(background);
        if (asked != null && asked == ShopItem.freeBackground(before) && !owns(u, asked)) {
            ShopItem now = ShopItem.freeBackground(area);
            background = now == null ? null : now.name();
        }
        String bg = check(u, background, ShopItem.Kind.BACKGROUND);
        if (bg == null && before == null && area != null) bg = ShopItem.freeBackground(area).name();
        jdbc.update("update user_settings set background = ?, background_on = ?, palette = ? where user_id = ?",
                bg, backgroundOn, check(u, palette, ShopItem.Kind.PALETTE), u);
        return state(u);
    }

    private String check(UUID u, String code, ShopItem.Kind kind) {
        if (code == null || code.isBlank()) return null;
        ShopItem i = ShopItem.parse(code);
        if (i == null || i.kind != kind || !owns(u, i)) throw ApiException.badRequest("validation", "Item not owned");
        return i.name();
    }

    /* ---------------- personal rewards ---------------- */
    private static String name(String n) {
        if (n == null || n.isBlank() || n.trim().length() > 80) throw ApiException.badRequest("validation", "Invalid name");
        return n.trim();
    }
    private static void price(int p) { if (p < 1 || p > 100_000) throw ApiException.badRequest("validation", "Invalid price"); }
    private static String icon(String i) { return i == null || i.isBlank() || i.length() > 30 ? "gift" : i; }

    public Rewards rewards(UUID u) {
        var list = jdbc.query("select id, name, icon, price, archived from personal_rewards where user_id = ? order by archived, price, created_at",
                (rs, i) -> new Reward(rs.getObject(1, UUID.class), rs.getString(2), rs.getString(3), rs.getInt(4), rs.getBoolean(5)), u);
        var history = jdbc.query("select id, name, price, redeemed_on from personal_reward_redemptions where user_id = ? order by created_at desc limit 30",
                (rs, i) -> new Redemption(rs.getObject(1, UUID.class), rs.getString(2), rs.getInt(3), rs.getDate(4).toLocalDate().toString()), u);
        return new Rewards(gamification.ensure(u).getTokens(), list, history);
    }

    @Transactional
    public Rewards createReward(UUID u, String n, String ic, int p) {
        price(p);
        jdbc.update("insert into personal_rewards (user_id, name, icon, price) values (?,?,?,?)", u, name(n), icon(ic), p);
        return rewards(u);
    }

    @Transactional
    public Rewards updateReward(UUID u, UUID id, String n, String ic, int p, boolean archived) {
        price(p);
        int c = jdbc.update("update personal_rewards set name = ?, icon = ?, price = ?, archived = ? where id = ? and user_id = ?", name(n), icon(ic), p, archived, id, u);
        if (c == 0) throw ApiException.notFound("reward", "Reward not found");
        return rewards(u);
    }

    @Transactional
    public Rewards deleteReward(UUID u, UUID id) {
        jdbc.update("delete from personal_rewards where id = ? and user_id = ?", id, u);
        return rewards(u);
    }

    @Transactional
    public Rewards redeem(UUID u, UUID id) {
        var r = jdbc.query("select name, price, archived from personal_rewards where id = ? and user_id = ?",
                (rs, i) -> new Object[] { rs.getString(1), rs.getInt(2), rs.getBoolean(3) }, id, u).stream().findFirst()
                .orElseThrow(() -> ApiException.notFound("reward", "Reward not found"));
        if ((Boolean) r[2]) throw ApiException.conflict("archived", "Reward archived");
        LocalDate day = today(u);
        gamification.spend(u, (Integer) r[1], "reward:" + r[0], day);
        jdbc.update("insert into personal_reward_redemptions (reward_id, user_id, name, price, redeemed_on) values (?,?,?,?,?)", id, u, r[0], r[1], Date.valueOf(day));
        return rewards(u);
    }

    private LocalDate today(UUID u) {
        var s = jdbc.queryForMap("select timezone, day_start_time from user_settings where user_id = ?", u);
        return DayCalendar.today(Instant.now(), ZoneId.of((String) s.get("timezone")), ((java.sql.Time) s.get("day_start_time")).toLocalTime());
    }
}
