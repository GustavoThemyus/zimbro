package app.zimbro.pictures;

import app.zimbro.config.ApiException;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * Keeps the picture of a goal, for every kind of goal. Each kind names its two tables through {@link Kind} (never
 * free text, so no SQL is built from input): the goal row holds image key, focus and version; the image table holds
 * the user's own bytes. Ownership is checked by the caller before any of these runs.
 */
@Component
public class GoalPictureStore {
    public enum Kind {
        FINANCE("finance_goals", "finance_goal_images"),
        LIFE("life_goals", "life_goal_images");
        final String goals, images;
        Kind(String goals, String images) { this.goals = goals; this.images = images; }
    }

    public record Picture(String mime, byte[] bytes) {}

    private final JdbcTemplate jdbc;
    public GoalPictureStore(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    /** image: null keeps it, "" removes it, "custom" keeps an uploaded one, otherwise a ready-made key. focus: null keeps it. */
    public void apply(Kind k, UUID goalId, String image, Integer focus) {
        if (focus != null) {
            if (focus < 0 || focus > 100) throw ApiException.badRequest("validation", "Invalid image focus");
            jdbc.update("update " + k.goals + " set image_focus = ? where id = ?", focus, goalId);
        }
        if (image == null) return;
        if (image.isEmpty()) {
            jdbc.update("delete from " + k.images + " where goal_id = ?", goalId);
            jdbc.update("update " + k.goals + " set image = null, image_version = image_version + 1 where id = ?", goalId);
        } else if ("custom".equals(image)) {
            Integer has = jdbc.queryForObject("select count(*) from " + k.images + " where goal_id = ?", Integer.class, goalId);
            if (has == null || has == 0) throw ApiException.badRequest("validation", "No picture uploaded");
            jdbc.update("update " + k.goals + " set image = 'custom' where id = ?", goalId);
        } else {
            if (!PictureRules.READY.contains(image)) throw ApiException.badRequest("validation", "Unknown picture");
            jdbc.update("delete from " + k.images + " where goal_id = ?", goalId);
            jdbc.update("update " + k.goals + " set image = ?, image_version = image_version + 1 where id = ?", image, goalId);
        }
    }

    /** The user's own picture, already shrunk by the app: WebP, JPEG or PNG, checked by its first bytes, at most 400 KB. */
    public void upload(Kind k, UUID goalId, byte[] bytes) {
        String mime = PictureRules.mime(bytes);
        if (mime == null) throw ApiException.badRequest("validation", "Send a WebP, JPEG or PNG picture");
        if (bytes.length > PictureRules.MAX_BYTES) throw ApiException.badRequest("validation", "Picture too large");
        jdbc.update("insert into " + k.images + " (goal_id, mime, bytes) values (?,?,?) on conflict (goal_id) do update set mime = excluded.mime, bytes = excluded.bytes", goalId, mime, bytes);
        jdbc.update("update " + k.goals + " set image = 'custom', image_version = image_version + 1 where id = ?", goalId);
    }

    public Picture load(Kind k, UUID goalId) {
        var list = jdbc.query("select mime, bytes from " + k.images + " where goal_id = ?", (rs, i) -> new Picture(rs.getString("mime"), rs.getBytes("bytes")), goalId);
        if (list.isEmpty()) throw ApiException.notFound("not_found", "No picture");
        return list.get(0);
    }
}
