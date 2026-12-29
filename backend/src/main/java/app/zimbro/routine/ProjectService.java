package app.zimbro.routine;

import app.zimbro.config.ApiException;
import java.sql.Date;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

/** Projects: a name, a work area with that area's own fields (ProjectFields), a colour, an optional deadline and notes. Tasks point at them. */
@Service
public class ProjectService {
    private static final ObjectMapper JSON = new ObjectMapper();
    private static final TypeReference<LinkedHashMap<String, String>> MAP = new TypeReference<>() {};

    private final JdbcTemplate jdbc;
    private final RoutineService routine;

    public ProjectService(JdbcTemplate jdbc, RoutineService routine) { this.jdbc = jdbc; this.routine = routine; }

    /** total / done / doing: task counts. completed: it has enough tasks and none open (what pays the bonus). */
    public record Project(UUID id, String name, String area, String color, String deadline, Map<String, String> fields, String notes,
                          String archivedOn, int total, int done, int doing, boolean completed) {}
    public record ProjectInput(String name, String area, String color, String deadline, Map<String, String> fields, String notes) {}

    private static Map<String, String> read(String json) {
        try { return json == null ? Map.of() : JSON.readValue(json, MAP); } catch (Exception e) { return Map.of(); }
    }

    private static final String SELECT = "select p.*, (select count(*) from routine_tasks t where t.project_id = p.id) total, "
        + "(select count(*) from routine_tasks t where t.project_id = p.id and t.done_on is not null) done, "
        + "(select count(*) from routine_tasks t where t.project_id = p.id and t.done_on is null and t.started_on is not null) doing "
        + "from routine_projects p ";

    private Project row(java.sql.ResultSet rs) throws java.sql.SQLException {
        int total = rs.getInt("total"), done = rs.getInt("done");
        return new Project((UUID) rs.getObject("id"), rs.getString("name"), rs.getString("area"), rs.getString("color"),
            rs.getDate("deadline") == null ? null : rs.getDate("deadline").toString(), read(rs.getString("fields")), rs.getString("notes"),
            rs.getDate("archived_on") == null ? null : rs.getDate("archived_on").toString(), total, done, rs.getInt("doing"),
            RoutineService.projectComplete(new int[] { total, total - done }));
    }

    /** Open projects first (nearest deadline first), then completed ones; archived at the end. */
    @Transactional(readOnly = true)
    public List<Project> list(UUID userId) {
        return jdbc.query(SELECT + "where p.user_id = ? order by p.archived_on nulls first, p.deadline nulls last, p.created_at", (rs, i) -> row(rs), userId);
    }

    private Project one(UUID id) { return jdbc.query(SELECT + "where p.id = ?", (rs, i) -> row(rs), id).get(0); }

    private void owns(UUID userId, UUID id) {
        Integer n = jdbc.queryForObject("select count(*) from routine_projects where id = ? and user_id = ?", Integer.class, id, userId);
        if (n == null || n == 0) throw ApiException.notFound("not_found", "Not found");
    }

    private record Clean(String name, String area, String color, Date deadline, String fields, String notes) {}

    private static Clean clean(ProjectInput in) {
        if (in == null || in.name() == null || in.name().isBlank() || in.name().trim().length() > 80) throw ApiException.badRequest("validation", "Invalid name");
        String area = in.area() == null ? "OTHER" : in.area();
        if (!ProjectFields.knownArea(area)) throw ApiException.badRequest("validation", "Invalid area");
        String color = in.color() == null || !in.color().matches("#[0-9a-fA-F]{6}") ? "#8a8380" : in.color().toLowerCase();
        Date deadline = null;
        if (in.deadline() != null && !in.deadline().isBlank()) {
            try { deadline = Date.valueOf(LocalDate.parse(in.deadline())); } catch (Exception e) { throw ApiException.badRequest("validation", "Invalid deadline"); }
        }
        String notes = in.notes() == null ? "" : in.notes().trim();
        if (notes.length() > 500) throw ApiException.badRequest("validation", "Notes too long");
        String fields;
        try { fields = JSON.writeValueAsString(ProjectFields.clean(area, in.fields())); } catch (ApiException e) { throw e; } catch (Exception e) { throw ApiException.badRequest("validation", "Invalid fields"); }
        return new Clean(in.name().trim(), area, color, deadline, fields, notes);
    }

    @Transactional
    public Project create(UUID userId, ProjectInput in) {
        Clean c = clean(in);
        UUID id = jdbc.queryForObject("insert into routine_projects (user_id, name, area, color, deadline, fields, notes) values (?,?,?,?,?,?::jsonb,?) returning id",
            UUID.class, userId, c.name(), c.area(), c.color(), c.deadline(), c.fields(), c.notes());
        return one(id);
    }

    @Transactional
    public Project update(UUID userId, UUID id, ProjectInput in) {
        owns(userId, id);
        Clean c = clean(in);
        jdbc.update("update routine_projects set name = ?, area = ?, color = ?, deadline = ?, fields = ?::jsonb, notes = ? where id = ?",
            c.name(), c.area(), c.color(), c.deadline(), c.fields(), c.notes(), id);
        return one(id);
    }

    /** Archive (on) puts it away with its tasks and keeps its bonus; off brings it back. */
    @Transactional
    public Project archive(UUID userId, UUID id, boolean on, Instant now) {
        owns(userId, id);
        jdbc.update("update routine_projects set archived_on = ? where id = ?", on ? Date.valueOf(routine.today(userId, now)) : null, id);
        return one(id);
    }

    /** Deleting keeps the tasks (they become loose tasks) and the bonus already paid. */
    @Transactional
    public void delete(UUID userId, UUID id) {
        owns(userId, id);
        jdbc.update("delete from routine_projects where id = ?", id);
    }
}
