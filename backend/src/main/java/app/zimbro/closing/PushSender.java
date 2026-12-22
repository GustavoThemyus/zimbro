package app.zimbro.closing;

import java.security.Security;
import java.util.List;
import java.util.UUID;
import nl.martijndwars.webpush.Notification;
import org.bouncycastle.jce.provider.BouncyCastleProvider;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/** Web Push (VAPID). Disabled when keys are not configured, so dev and tests need nothing. */
@Service
public class PushSender {
    private static final Logger log = LoggerFactory.getLogger(PushSender.class);
    private final JdbcTemplate jdbc;
    private final String publicKey;
    private nl.martijndwars.webpush.PushService push;

    public PushSender(JdbcTemplate jdbc, @Value("${zimbro.push.public-key:}") String publicKey,
                      @Value("${zimbro.push.private-key:}") String privateKey, @Value("${zimbro.push.subject:mailto:admin@example.com}") String subject) {
        this.jdbc = jdbc; this.publicKey = publicKey;
        if (!publicKey.isBlank() && !privateKey.isBlank()) {
            try {
                if (Security.getProvider(BouncyCastleProvider.PROVIDER_NAME) == null) Security.addProvider(new BouncyCastleProvider());
                this.push = new nl.martijndwars.webpush.PushService(publicKey, privateKey, subject);
            } catch (Exception e) { log.warn("Web Push disabled: {}", e.getMessage()); }
        }
    }

    public boolean enabled() { return push != null; }
    public String publicKey() { return publicKey; }

    public void subscribe(UUID userId, String endpoint, String p256dh, String auth) {
        jdbc.update("insert into push_subscriptions (id, user_id, endpoint, p256dh, auth) values (?,?,?,?,?) on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth",
                UUID.randomUUID(), userId, endpoint, p256dh, auth);
    }

    public void unsubscribe(UUID userId, String endpoint) {
        jdbc.update("delete from push_subscriptions where user_id = ? and endpoint = ?", userId, endpoint);
    }

    /** Sends to every device of the user; drops subscriptions the push service reports as gone. Returns how many succeeded. */
    public int send(UUID userId, String payloadJson) {
        if (push == null) return 0;
        int ok = 0;
        List<String[]> subs = jdbc.query("select endpoint, p256dh, auth from push_subscriptions where user_id = ?",
                (r, i) -> new String[] { r.getString(1), r.getString(2), r.getString(3) }, userId);
        for (String[] s : subs) {
            try {
                var res = push.send(new Notification(s[0], s[1], s[2], payloadJson));
                int code = res.getStatusLine().getStatusCode();
                if (code == 404 || code == 410) jdbc.update("delete from push_subscriptions where endpoint = ?", s[0]);
                else if (code < 300) ok++;
            } catch (Exception e) { log.warn("push failed: {}", e.getMessage()); }
        }
        return ok;
    }
}
