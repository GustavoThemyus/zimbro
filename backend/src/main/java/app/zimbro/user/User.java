package app.zimbro.user;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "users")
public class User {
    @Id private UUID id;
    @Column(nullable = false) private String email;
    @Column(name = "password_hash", nullable = false) private String passwordHash;
    @Column(name = "display_name", nullable = false) private String displayName;
    @Column(name = "created_at", nullable = false) private Instant createdAt = Instant.now();

    protected User() {}

    public User(UUID id, String email, String passwordHash, String displayName) {
        this.id = id; this.email = email; this.passwordHash = passwordHash; this.displayName = displayName;
    }

    public UUID getId() { return id; }
    public String getEmail() { return email; }
    public String getPasswordHash() { return passwordHash; }
    public String getDisplayName() { return displayName; }
    public Instant getCreatedAt() { return createdAt; }
    public void setDisplayName(String displayName) { this.displayName = displayName; }
    public void setPasswordHash(String hash) { this.passwordHash = hash; }
}
