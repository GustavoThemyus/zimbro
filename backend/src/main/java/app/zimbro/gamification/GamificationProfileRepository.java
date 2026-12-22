package app.zimbro.gamification;

import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface GamificationProfileRepository extends JpaRepository<GamificationProfile, UUID> {}
