package app.zimbro.gamification;

import app.zimbro.config.ApiException;
import java.time.LocalDate;
import java.util.UUID;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class GamificationService {
    private final GamificationProfileRepository profiles;
    private final GamificationEventRepository events;

    public GamificationService(GamificationProfileRepository profiles, GamificationEventRepository events) {
        this.profiles = profiles; this.events = events;
    }

    @Transactional
    public GamificationProfile ensure(UUID userId) {
        return profiles.findById(userId).orElseGet(() -> profiles.save(new GamificationProfile(userId)));
    }

    /** Positive reinforcement. Finance is multiplied (see GamificationMath.tokenPercent). */
    @Transactional
    public AwardResult award(UUID userId, Module module, int baseTokens, int baseXp, String reason, LocalDate on) {
        if (baseTokens < 0 || baseXp < 0) throw ApiException.badRequest("validation", "Negative award");
        GamificationProfile p = ensure(userId);
        int tokens = GamificationMath.tokensFor(module, baseTokens);
        int xp = GamificationMath.tokensFor(module, baseXp);
        p.addTokens(tokens);
        p.addXp(module, xp);
        events.save(new GamificationEvent(userId, module, "AWARD", tokens, xp, reason, on));
        return new AwardResult(tokens, xp);
    }

    /** Undoes a reward when the action that earned it is undone (habit unchecked, task reopened). Logged as REVOKE. */
    @Transactional
    public AwardResult revoke(UUID userId, Module module, int tokens, int xp, String reason, LocalDate on) {
        if (tokens <= 0 && xp <= 0) return new AwardResult(0, 0);
        GamificationProfile p = ensure(userId);
        int xpBack = (int) Math.min(Math.max(0, xp), p.xp(module));
        p.takeBack(Math.max(0, tokens));
        p.addXp(module, -xpBack);
        events.save(new GamificationEvent(userId, module, "REVOKE", -Math.max(0, tokens), -xpBack, "revoke:" + reason, on));
        return new AwardResult(-Math.max(0, tokens), -xpBack);
    }

    /** Undoes the latest award logged with exactly this reason (used for achievements, whose reason is unique per tier). */
    @Transactional
    public AwardResult revokeByReason(UUID userId, String reason, LocalDate on) {
        var last = events.findFirstByUserIdAndKindAndReasonOrderByCreatedAtDesc(userId, "AWARD", reason);
        if (last.isEmpty()) return new AwardResult(0, 0);
        var e = last.get();
        return revoke(userId, e.getModule(), e.getTokens(), e.getXp(), reason, on);
    }

    /** Slow, bounded penalty for something pending for {@code overdueDays}. Never below the user's floor. */
    @Transactional
    public AwardResult penalize(UUID userId, Module module, int overdueDays, String reason, LocalDate on) {
        return penalize(userId, module, overdueDays, reason, on, Integer.MAX_VALUE);
    }

    /** Same, but never takes more than {@code maxLoss} in this call (used to keep a whole day's penalties under the daily cap). */
    @Transactional
    public AwardResult penalize(UUID userId, Module module, int overdueDays, String reason, LocalDate on, int maxLoss) {
        GamificationProfile p = ensure(userId);
        int raw = Math.min(maxLoss, GamificationMath.penaltyTokens(overdueDays, p.getGraceDays(), p.getPenaltyBase(), p.getPenaltyDailyCap()));
        int loss = GamificationMath.clampLoss(p.getTokens(), p.getTokenFloor(), raw);
        if (loss <= 0) return new AwardResult(0, 0);
        int xpLoss = (int) Math.min(loss, p.xp(module));
        p.addTokens(-loss);
        p.addXp(module, -xpLoss);
        events.save(new GamificationEvent(userId, module, "PENALTY", -loss, -xpLoss, reason, on));
        return new AwardResult(-loss, -xpLoss);
    }

    @Transactional(readOnly = true)
    public int dailyPenaltyCap(UUID userId) { return profiles.findById(userId).map(GamificationProfile::getPenaltyDailyCap).orElse(10); }

    @Transactional
    public void spend(UUID userId, int tokens, String reason, LocalDate on) {
        if (tokens <= 0) throw ApiException.badRequest("validation", "Invalid price");
        GamificationProfile p = ensure(userId);
        if (p.getTokens() < tokens) throw ApiException.conflict("not_enough_tokens", "Not enough tokens");
        p.addTokens(-tokens);
        events.save(new GamificationEvent(userId, Module.SYSTEM, "SPEND", -tokens, 0, reason, on));
    }

    @Transactional
    public void updateRules(UUID userId, int grace, int base, int cap, int floor) {
        if (grace < 0 || grace > 30 || base < 0 || base > 50 || cap < 0 || cap > 100 || floor < 0)
            throw ApiException.badRequest("validation", "Invalid rules");
        ensure(userId).setRules(grace, base, cap, floor);
    }

    /** Marks every level up to {@code level} as celebrated. Only moves forward and never past the real level. */
    @Transactional
    public Summary celebrated(UUID userId, int level) {
        GamificationProfile p = ensure(userId);
        int current = GamificationMath.levelOf(p.totalXp()).level();
        if (level < 1 || level > current) throw ApiException.badRequest("validation", "Invalid level");
        if (level > p.getLevelCelebrated()) p.setLevelCelebrated(level);
        return summary(userId);
    }

    @Transactional
    public Summary summary(UUID userId) {
        GamificationProfile p = ensure(userId);
        int current = GamificationMath.levelOf(p.totalXp()).level();
        // First time (or accounts from before levels were celebrated): start from where they are, no retroactive party.
        if (p.getLevelCelebrated() <= 0) p.setLevelCelebrated(current);
        var recent = events.findByUserIdOrderByCreatedAtDesc(userId, PageRequest.of(0, 20)).stream()
                .map(e -> new EventDto(e.getModule().name(), e.getKind(), e.getTokens(), e.getXp(), e.getReason(), e.getOccurredOn().toString()))
                .toList();
        return new Summary(p.getTokens(), level(p.totalXp(), p.totalXp()), GamificationMath.rankIndex(current), p.getLevelCelebrated(),
                level(p.getXpFinance(), p.getXpFinance()), level(p.getXpRoutine(), p.getXpRoutine()), level(p.getXpTraining(), p.getXpTraining()), level(p.getXpBjj(), p.getXpBjj()),
                new Rules(p.getGraceDays(), p.getPenaltyBase(), p.getPenaltyDailyCap(), p.getTokenFloor()), recent, java.util.List.of());
    }

    private static LevelDto level(long xp, long total) {
        var l = GamificationMath.levelOf(xp);
        return new LevelDto(l.level(), l.xpIntoLevel(), l.xpForNext(), total);
    }

    public record AwardResult(int tokens, int xp) {}
    public record LevelDto(int level, long xpIntoLevel, long xpForNext, long totalXp) {}
    public record Rules(int graceDays, int penaltyBase, int penaltyDailyCap, int tokenFloor) {}
    public record EventDto(String module, String kind, int tokens, int xp, String reason, String date) {}
    public record Summary(long tokens, LevelDto global, int rankIndex, int levelCelebrated, LevelDto finance, LevelDto routine, LevelDto training, LevelDto bjj,
                          Rules rules, java.util.List<EventDto> recent, java.util.List<?> newAchievements) {
        public Summary withNew(java.util.List<?> unseen) {
            return new Summary(tokens, global, rankIndex, levelCelebrated, finance, routine, training, bjj, rules, recent, unseen);
        }
    }
}
