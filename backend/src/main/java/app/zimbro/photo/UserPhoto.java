package app.zimbro.photo;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "user_photos")
public class UserPhoto {
    @Id @Column(name = "user_id") private UUID userId;
    @Column(nullable = false) private byte[] content;
    @Column(name = "content_type", nullable = false) private String contentType;
    @Column(name = "updated_at", nullable = false) private Instant updatedAt = Instant.now();

    protected UserPhoto() {}
    public UserPhoto(UUID userId, byte[] content, String contentType) {
        this.userId = userId; this.content = content; this.contentType = contentType;
    }
    public byte[] getContent() { return content; }
    public String getContentType() { return contentType; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void replace(byte[] content, String contentType) {
        this.content = content; this.contentType = contentType; this.updatedAt = Instant.now();
    }
}
