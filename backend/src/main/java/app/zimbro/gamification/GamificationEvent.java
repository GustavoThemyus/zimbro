package app.zimbro.gamification;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "gamification_events")
public class GamificationEvent {
    @Id private UUID id = UUID.randomUUID();
    @Column(name = "user_id", nullable = false) private UUID userId;
    @Enumerated(EnumType.STRING) @Column(nullable = false) private Module module;
    @Column(nullable = false) private String kind;
    private int tokens;
    private int xp;
    @Column(nullable = false) private String reason;
    @Column(name = "occurred_on", nullable = false) private LocalDate occurredOn;
    @Column(name = "created_at", nullable = false) private Instant createdAt = Instant.now();

    protected GamificationEvent() {}
    public GamificationEvent(UUID userId, Module module, String kind, int tokens, int xp, String reason, LocalDate on) {
        this.userId = userId; this.module = module; this.kind = kind; this.tokens = tokens; this.xp = xp;
        this.reason = reason; this.occurredOn = on;
    }
    public UUID getId() { return id; }
    public Module getModule() { return module; }
    public String getKind() { return kind; }
    public int getTokens() { return tokens; }
    public int getXp() { return xp; }
    public String getReason() { return reason; }
    public LocalDate getOccurredOn() { return occurredOn; }
    public Instant getCreatedAt() { return createdAt; }
}
