package app.zimbro.auth;

import app.zimbro.config.ApiException;
import app.zimbro.gamification.GamificationService;
import app.zimbro.settings.UserSettings;
import app.zimbro.settings.UserSettingsRepository;
import app.zimbro.user.User;
import app.zimbro.user.UserRepository;
import java.time.Instant;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {
    private final UserRepository users;
    private final UserSettingsRepository settings;
    private final RefreshTokenRepository refreshTokens;
    private final GamificationService gamification;
    private final PasswordEncoder encoder;
    private final TokenService tokens;

    public AuthService(UserRepository users, UserSettingsRepository settings, RefreshTokenRepository refreshTokens,
                       GamificationService gamification, PasswordEncoder encoder, TokenService tokens) {
        this.users = users; this.settings = settings; this.refreshTokens = refreshTokens;
        this.gamification = gamification; this.encoder = encoder; this.tokens = tokens;
    }

    public record Session(UUID userId, String accessToken, long expiresInSeconds, String refreshToken) {}

    @Transactional
    public Session register(String email, String password, String displayName, String language) {
        String normalized = email.trim().toLowerCase();
        if (users.findByEmailIgnoreCase(normalized).isPresent()) throw ApiException.conflict("email_taken", "Email already registered");
        User user = new User(UUID.randomUUID(), normalized, encoder.encode(password), displayName.trim());
        try {
            users.saveAndFlush(user);
        } catch (DataIntegrityViolationException e) {
            throw ApiException.conflict("email_taken", "Email already registered");
        }
        String lang = "en".equalsIgnoreCase(language) ? "en" : "pt-BR";
        settings.save(new UserSettings(user.getId(), lang));
        gamification.ensure(user.getId());
        return issue(user.getId());
    }

    @Transactional
    public Session login(String email, String password) {
        User user = users.findByEmailIgnoreCase(email.trim()).orElse(null);
        // Same error and similar work for unknown email vs wrong password.
        boolean ok = encoder.matches(password, user != null ? user.getPasswordHash() : DUMMY_HASH);
        if (user == null || !ok) throw ApiException.unauthorized("bad_credentials", "Invalid email or password");
        return issue(user.getId());
    }

    static final java.time.Duration REUSE_GRACE = java.time.Duration.ofSeconds(30);

    // noRollbackFor: the family revocation on token reuse must commit even though we then throw.
    @Transactional(noRollbackFor = ApiException.class)
    public Session refresh(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) throw ApiException.unauthorized("no_session", "No session");
        RefreshToken stored = refreshTokens.findByTokenHash(TokenService.hash(rawToken))
                .orElseThrow(() -> ApiException.unauthorized("no_session", "Invalid session"));
        Instant now = Instant.now();
        if (stored.isRevoked()) {
            // Two tabs refreshing a moment apart both send the cookie they had: the later one is a race, not theft.
            if (stored.getRotatedAt() != null && stored.getRotatedAt().isAfter(now.minus(REUSE_GRACE))) return issue(stored.getUserId());
            // Reuse of a rotated token after that: assume theft, drop every session of that user.
            refreshTokens.revokeAllForUser(stored.getUserId());
            throw ApiException.unauthorized("session_reused", "Session revoked");
        }
        if (stored.getExpiresAt().isBefore(now)) throw ApiException.unauthorized("session_expired", "Session expired");
        stored.rotate(now);
        return issue(stored.getUserId());
    }

    @Transactional
    public void logout(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) return;
        refreshTokens.findByTokenHash(TokenService.hash(rawToken)).ifPresent(RefreshToken::revoke);
    }

    /** Erases the account and everything in it (every table cascades from users). The password is asked again. */
    @Transactional
    public void deleteAccount(UUID userId, String password) {
        User user = users.findById(userId).orElseThrow(() -> ApiException.unauthorized("no_user", "User not found"));
        if (password == null || !encoder.matches(password, user.getPasswordHash()))
            throw new ApiException(org.springframework.http.HttpStatus.FORBIDDEN, "wrong_password", "Wrong password");
        users.delete(user);
        users.flush();
    }

    private Session issue(UUID userId) {
        String raw = tokens.newRefreshToken();
        refreshTokens.save(new RefreshToken(userId, TokenService.hash(raw), Instant.now().plus(tokens.refreshTtl())));
        return new Session(userId, tokens.accessToken(userId), tokens.accessTtlSeconds(), raw);
    }

    private static final String DUMMY_HASH = "$2a$10$7EqJtq98hPqEX7fNZaFWoOhi5BFhtZnjSZMGmx4ecH3Fb8BRXNsFi";
}
