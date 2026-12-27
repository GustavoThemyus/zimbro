package app.zimbro.gamification;

import jakarta.persistence.*;
import java.util.UUID;

@Entity
@Table(name = "gamification_profile")
public class GamificationProfile {
    @Id @Column(name = "user_id") private UUID userId;
    private long tokens;
    @Column(name = "xp_finance") private long xpFinance;
    @Column(name = "xp_routine") private long xpRoutine;
    @Column(name = "xp_training") private long xpTraining;
    @Column(name = "xp_bjj") private long xpBjj;
    @Column(name = "xp_system") private long xpSystem;
    @Column(name = "level_celebrated") private int levelCelebrated;
    @Column(name = "grace_days") private int graceDays = 2;
    @Column(name = "penalty_base") private int penaltyBase = 3;
    @Column(name = "penalty_daily_cap") private int penaltyDailyCap = 10;
    @Column(name = "token_floor") private int tokenFloor = 0;

    protected GamificationProfile() {}
    public GamificationProfile(UUID userId) { this.userId = userId; }

    public long getTokens() { return tokens; }
    public long getXpFinance() { return xpFinance; }
    public long getXpRoutine() { return xpRoutine; }
    public long getXpTraining() { return xpTraining; }
    public long getXpBjj() { return xpBjj; }
    public int getGraceDays() { return graceDays; }
    public int getPenaltyBase() { return penaltyBase; }
    public int getPenaltyDailyCap() { return penaltyDailyCap; }
    public int getTokenFloor() { return tokenFloor; }
    public long getXpSystem() { return xpSystem; }
    public int getLevelCelebrated() { return levelCelebrated; }
    public void setLevelCelebrated(int level) { this.levelCelebrated = level; }
    public long totalXp() { return xpFinance + xpRoutine + xpTraining + xpBjj + xpSystem; }

    public long xp(Module m) {
        return switch (m) { case FINANCE -> xpFinance; case ROUTINE -> xpRoutine; case TRAINING -> xpTraining; case BJJ -> xpBjj; case SYSTEM -> xpSystem; };
    }

    public void addTokens(long delta) { this.tokens = Math.max(0, this.tokens + delta); }
    /** Takes back tokens that were paid for something undone; may go below zero if they were already spent. */
    public void takeBack(long tokens) { this.tokens -= tokens; }

    public void addXp(Module m, long delta) {
        switch (m) {
            case FINANCE -> xpFinance = Math.max(0, xpFinance + delta);
            case ROUTINE -> xpRoutine = Math.max(0, xpRoutine + delta);
            case TRAINING -> xpTraining = Math.max(0, xpTraining + delta);
            case BJJ -> xpBjj = Math.max(0, xpBjj + delta);
            case SYSTEM -> xpSystem = Math.max(0, xpSystem + delta);
        }
    }

    public void setRules(int graceDays, int penaltyBase, int penaltyDailyCap, int tokenFloor) {
        this.graceDays = graceDays; this.penaltyBase = penaltyBase;
        this.penaltyDailyCap = penaltyDailyCap; this.tokenFloor = tokenFloor;
    }
}
