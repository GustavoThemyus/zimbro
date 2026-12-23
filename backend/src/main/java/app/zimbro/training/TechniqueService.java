package app.zimbro.training;

import app.zimbro.config.ApiException;
import java.sql.Date;
import java.util.*;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Jiu-jitsu techniques: mastery 1 (knows it) to 5 (teaches it) and affinity 1 to 5 (how much it suits the user's game). */
@Service
public class TechniqueService {
    public static final List<String> POSITIONS = List.of("GUARD", "PASSING", "SWEEP", "SUBMISSION", "DEFENSE", "TAKEDOWN", "MOUNT", "BACK", "OTHER");
    static final int MAX_TECHNIQUES = 500;

    private final JdbcTemplate jdbc;
    public TechniqueService(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    public record Input(String name, String position, Integer mastery, Integer affinity, String notes) {}
    public record Technique(UUID id, String name, String position, int mastery, int affinity, String notes, String lastDrilledOn, int drilledCount) {}

    private static final String COLS = "id, name, position, mastery, affinity, notes, last_drilled_on, drilled_count";
    private static Technique map(java.sql.ResultSet rs) throws java.sql.SQLException {
        Date d = rs.getDate(7);
        return new Technique(rs.getObject(1, UUID.class), rs.getString(2), rs.getString(3), rs.getInt(4), rs.getInt(5), rs.getString(6), d == null ? null : d.toLocalDate().toString(), rs.getInt(8));
    }

    @Transactional(readOnly = true)
    public List<Technique> list(UUID u) {
        return jdbc.query("select " + COLS + " from bjj_techniques where user_id = ? order by mastery desc, affinity desc, lower(name)", (rs, i) -> map(rs), u);
    }

    private record Clean(String name, String position, int mastery, int affinity, String notes) {}
    private static Clean clean(Input in) {
        String name = in.name() == null ? "" : in.name().trim();
        if (name.isEmpty() || name.length() > 80) throw ApiException.badRequest("validation", "Invalid name");
        String pos = in.position() == null ? "OTHER" : in.position();
        if (!POSITIONS.contains(pos)) throw ApiException.badRequest("validation", "Invalid position");
        int m = in.mastery() == null ? 1 : in.mastery(), a = in.affinity() == null ? 3 : in.affinity();
        if (m < 1 || m > 5 || a < 1 || a > 5) throw ApiException.badRequest("validation", "Invalid level");
        String notes = in.notes() == null ? "" : in.notes().trim();
        if (notes.length() > 500) throw ApiException.badRequest("validation", "Notes too long");
        return new Clean(name, pos, m, a, notes);
    }

    private Technique one(UUID u, UUID id) {
        return jdbc.query("select " + COLS + " from bjj_techniques where id = ? and user_id = ?", (rs, i) -> map(rs), id, u).stream().findFirst()
            .orElseThrow(() -> ApiException.notFound("not_found", "Not found"));
    }

    @Transactional
    public Technique create(UUID u, Input in) {
        Clean c = clean(in);
        Integer n = jdbc.queryForObject("select count(*) from bjj_techniques where user_id = ?", Integer.class, u);
        if (n != null && n >= MAX_TECHNIQUES) throw ApiException.badRequest("validation", "Too many techniques");
        try {
            UUID id = jdbc.queryForObject("insert into bjj_techniques (user_id, name, position, mastery, affinity, notes) values (?,?,?,?,?,?) returning id",
                UUID.class, u, c.name(), c.position(), c.mastery(), c.affinity(), c.notes());
            return one(u, id);
        } catch (DuplicateKeyException e) { throw ApiException.conflict("duplicate", "You already have a technique with this name"); }
    }

    @Transactional
    public Technique update(UUID u, UUID id, Input in) {
        one(u, id);
        Clean c = clean(in);
        try {
            jdbc.update("update bjj_techniques set name = ?, position = ?, mastery = ?, affinity = ?, notes = ? where id = ?", c.name(), c.position(), c.mastery(), c.affinity(), c.notes(), id);
        } catch (DuplicateKeyException e) { throw ApiException.conflict("duplicate", "You already have a technique with this name"); }
        return one(u, id);
    }

    @Transactional
    public void delete(UUID u, UUID id) { jdbc.update("delete from bjj_techniques where id = ? and user_id = ?", id, u); }
}
