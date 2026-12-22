package app.zimbro.auth;

import app.zimbro.config.ApiException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.Cookie;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Duration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    static final String COOKIE = "zimbro_rt";
    private final AuthService auth;
    private final TokenService tokens;
    private final boolean secure;
    private final String sameSite;

    public AuthController(AuthService auth, TokenService tokens,
                          @Value("${zimbro.cookie.secure}") boolean secure,
                          @Value("${zimbro.cookie.same-site}") String sameSite) {
        this.auth = auth; this.tokens = tokens; this.secure = secure; this.sameSite = sameSite;
    }

    public record RegisterIn(@NotBlank @Email @Size(max = 254) String email,
                             @NotBlank @Size(min = 8, max = 128) String password,
                             @NotBlank @Size(max = 80) String displayName,
                             String language) {}
    public record LoginIn(@NotBlank String email, @NotBlank String password) {}
    public record TokenOut(String accessToken, long expiresIn) {}

    @PostMapping("/register")
    public TokenOut register(@Valid @RequestBody RegisterIn in, HttpServletResponse res) {
        return respond(auth.register(in.email(), in.password(), in.displayName(), in.language()), res);
    }

    @PostMapping("/login")
    public TokenOut login(@Valid @RequestBody LoginIn in, HttpServletResponse res) {
        return respond(auth.login(in.email(), in.password()), res);
    }

    @PostMapping("/refresh")
    public TokenOut refresh(HttpServletRequest req, HttpServletResponse res) {
        requireClientHeader(req);
        try {
            return respond(auth.refresh(cookie(req)), res);
        } catch (ApiException e) {
            clearCookie(res);
            throw e;
        }
    }

    @PostMapping("/logout")
    public void logout(HttpServletRequest req, HttpServletResponse res) {
        requireClientHeader(req);
        auth.logout(cookie(req));
        clearCookie(res);
    }

    /** Cross-site cookie endpoints demand a custom header, which forces a CORS preflight (CSRF guard). */
    private static void requireClientHeader(HttpServletRequest req) {
        if (!"web".equals(req.getHeader("X-Zimbro-Client"))) throw ApiException.badRequest("bad_client", "Missing client header");
    }

    private TokenOut respond(AuthService.Session s, HttpServletResponse res) {
        ResponseCookie c = ResponseCookie.from(COOKIE, s.refreshToken())
                .httpOnly(true).secure(secure).sameSite(sameSite).path("/api/auth")
                .maxAge(tokens.refreshTtl()).build();
        res.addHeader(HttpHeaders.SET_COOKIE, c.toString());
        return new TokenOut(s.accessToken(), s.expiresInSeconds());
    }

    private void clearCookie(HttpServletResponse res) {
        res.addHeader(HttpHeaders.SET_COOKIE, ResponseCookie.from(COOKIE, "")
                .httpOnly(true).secure(secure).sameSite(sameSite).path("/api/auth").maxAge(Duration.ZERO).build().toString());
    }

    private static String cookie(HttpServletRequest req) {
        if (req.getCookies() == null) return null;
        for (Cookie c : req.getCookies()) if (COOKIE.equals(c.getName())) return c.getValue();
        return null;
    }
}
