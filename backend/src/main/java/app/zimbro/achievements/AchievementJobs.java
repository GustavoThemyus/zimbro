package app.zimbro.achievements;

import java.time.LocalDate;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/**
 * Heavy achievement work (reading every metric is dozens of queries) kept off the request: it runs right after the
 * request's transaction commits, so undoing something answers at once. Tests run it inline (zimbro.achievements.async=false).
 */
@Component
public class AchievementJobs {
    private static final Logger log = LoggerFactory.getLogger(AchievementJobs.class);
    private final AchievementService achievements;
    private final boolean async;
    private final ExecutorService pool = Executors.newFixedThreadPool(2, (r) -> { Thread t = new Thread(r, "achievements"); t.setDaemon(true); return t; });

    public AchievementJobs(AchievementService achievements, @Value("${zimbro.achievements.async:true}") boolean async) {
        this.achievements = achievements; this.async = async;
    }

    public boolean async() { return async; }

    /** Takes back recently unlocked tiers the numbers no longer support, after the current transaction commits. */
    public void revokeLostSoon(UUID userId, LocalDate today) {
        Runnable job = () -> {
            try { achievements.revokeLost(userId, today); } catch (RuntimeException e) { log.warn("revokeLost failed for {}", userId, e); }
        };
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override public void afterCommit() { pool.submit(job); }
            });
        } else pool.submit(job);
    }
}
