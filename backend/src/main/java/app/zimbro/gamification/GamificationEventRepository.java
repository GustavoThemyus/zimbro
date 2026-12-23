package app.zimbro.gamification;

import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface GamificationEventRepository extends JpaRepository<GamificationEvent, UUID> {
    List<GamificationEvent> findByUserIdOrderByCreatedAtDesc(UUID userId, Pageable page);
    java.util.Optional<GamificationEvent> findFirstByUserIdAndKindAndReasonOrderByCreatedAtDesc(UUID userId, String kind, String reason);
}
