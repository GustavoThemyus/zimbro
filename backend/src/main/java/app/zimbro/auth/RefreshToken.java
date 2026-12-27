package app.zimbro.auth;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "refresh_tokens")
public class RefreshToken {
    @Id private UUID id = UUID.randomUUID();
    @Column(name = "user_id", nullable = false) private UUID userId;
    @Column(name = "token_hash", nullable = false) private String tokenHash;
    @Column(name = "expires_at", nullable = false) private Instant expiresAt;
    private boolean revoked;
    @Column(name = "created_at", nullable = false) private Instant createdAt = Instant.now();
    @Column(name = "rotated_at") private Instant rotatedAt;

    protected RefreshToken() {}
    public RefreshToken(UUID userId, String tokenHash, Instant expiresAt) {
        this.userId = userId; this.tokenHash = tokenHash; this.expiresAt = expiresAt;
    }
    public UUID getUserId() { return userId; }
    public Instant getExpiresAt() { return expiresAt; }
    public boolean isRevoked() { return revoked; }
    public void revoke() { this.revoked = true; }
    public Instant getRotatedAt() { return rotatedAt; }
    /** Swapped for a new token (not a logout): remembered so a parallel tab's late request isn't taken for theft. */
    public void rotate(Instant now) { this.revoked = true; this.rotatedAt = now; }
}
