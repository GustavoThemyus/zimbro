package app.zimbro.closing;

import app.zimbro.calendar.DayCalendar;
import app.zimbro.config.ApiException;
import app.zimbro.gamification.GamificationService;
import app.zimbro.routine.RoutineService;
import app.zimbro.training.TrainingService;
import app.zimbro.settings.UserSettings;
import app.zimbro.settings.UserSettingsRepository;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ClosingService {
    static final int LOOKBACK_DAYS = 13;

    private final JdbcTemplate jdbc;
    private final UserSettingsRepository settings;
    private final GamificationService gamification;
    private final RoutineService routine;
    private final TrainingService training;

    public ClosingService(JdbcTemplate jdbc, UserSettingsRepository settings, GamificationService gamification, RoutineService routine, TrainingService training,
                          app.zimbro.achievements.AchievementService achievements) {
        this.jdbc = jdbc; this.settings = settings; this.gamification = gamification; this.routine = routine; this.training = training; this.achievements = achievements;
    }
    private final app.zimbro.achievements.AchievementService achievements;

    /* ---------------- DTOs ---------------- */
    /** Full definition, for the editor. The rule is the user's own, so showing it there is fine. */
    public record QuestionDef(UUID id, String topic, String prompt, String type, List<String> choices, String positiveRule,
                              BigDecimal threshold, List<String> positiveValues, int position, boolean active) {}
    /** What the closing flow sees: no rule, so the user answers without knowing what counts. */
    public record QuestionView(UUID id, String prompt, String type, List<String> choices) {}
    public record TopicPending(String topic, List<QuestionView> questions) {}
    public record DayPending(String day, boolean isToday, int overdueDays, List<TopicPending> topics) {}
    public record Answer(UUID questionId, String value) {}
    public record Result(int tokens, int xp, boolean rewarded) {}
    public record QuestionInput(String topic, String prompt, String type, List<String> choices, String positiveRule,
                                BigDecimal threshold, List<String> positiveValues, Boolean active) {}

    /** The month view: one row per question (active, or answered that month), with its answers by day. */
    public record MonthAnswer(String day, String value, boolean positive) {}
    public record MonthQuestion(UUID id, String topic, String prompt, String type, List<MonthAnswer> answers) {}
    public record Month(String month, String today, List<MonthQuestion> questions) {}

    /* ---------------- helpers ---------------- */
    private UserSettings cfg(UUID u) {
        return settings.findById(u).orElseThrow(() -> ApiException.notFound("settings", "Settings not found"));
    }
    private LocalDate today(UserSettings s, Instant now) {
        return DayCalendar.today(now, ZoneId.of(s.getTimezone()), s.getDayStartTime());
    }

    private QuestionDef map(java.sql.ResultSet r, int i) throws java.sql.SQLException {
        return new QuestionDef(r.getObject("id", UUID.class), r.getString("topic"), r.getString("prompt"), r.getString("qtype"),
                ClosingRules.lines(r.getString("choices")), r.getString("positive_rule"), r.getBigDecimal("threshold"),
                ClosingRules.lines(r.getString("positive_values")), r.getInt("position"), r.getBoolean("active"));
    }

    /* ---------------- month ---------------- */
    @Transactional(readOnly = true)
    public Month month(UUID userId, String ym, Instant now) {
        LocalDate today = today(cfg(userId), now);
        java.time.YearMonth m;
        try { m = ym == null || ym.isBlank() ? java.time.YearMonth.from(today) : java.time.YearMonth.parse(ym); }
        catch (java.time.format.DateTimeParseException e) { throw ApiException.badRequest("validation", "Invalid month"); }
        if (m.isAfter(java.time.YearMonth.from(today))) throw ApiException.badRequest("validation", "Month is in the future");
        java.sql.Date from = java.sql.Date.valueOf(m.atDay(1)), to = java.sql.Date.valueOf(m.atEndOfMonth());
        Map<UUID, List<MonthAnswer>> byQ = new HashMap<>();
        jdbc.query("select question_id, day, value, positive from closing_answers where user_id = ? and day between ? and ? order by day", rs -> {
            byQ.computeIfAbsent(rs.getObject(1, UUID.class), k -> new ArrayList<>())
                .add(new MonthAnswer(rs.getDate(2).toLocalDate().toString(), rs.getString(3), rs.getBoolean(4)));
        }, userId, from, to);
        List<MonthQuestion> out = new ArrayList<>();
        jdbc.query("select id, topic, prompt, qtype, active from closing_questions where user_id = ? order by topic, position, created_at", rs -> {
            UUID id = rs.getObject(1, UUID.class);
            List<MonthAnswer> a2 = byQ.getOrDefault(id, List.of());
            if (rs.getBoolean(5) || !a2.isEmpty()) out.add(new MonthQuestion(id, rs.getString(2), rs.getString(3), rs.getString(4), a2));
        }, userId);
        return new Month(m.toString(), today.toString(), out);
    }

    /* ---------------- questions CRUD ---------------- */
    private void ensureSeeded(UUID userId) {
        Integer n = jdbc.queryForObject("select count(*) from closing_questions where user_id = ?", Integer.class, userId);
        if (n != null && n == 0) seed(userId, cfg(userId).getLanguage());
    }

    @Transactional
    public List<QuestionDef> list(UUID userId) {
        ensureSeeded(userId);
        return jdbc.query("select * from closing_questions where user_id = ? order by topic, position, created_at", this::map, userId);
    }

    @Transactional
    public QuestionDef create(UUID userId, QuestionInput in) {
        var v = check(in);
        Integer pos = jdbc.queryForObject("select coalesce(max(position), -1) + 1 from closing_questions where user_id = ? and topic = ?", Integer.class, userId, v.topic);
        UUID id = UUID.randomUUID();
        insert(id, userId, v, pos == null ? 0 : pos, in.active() == null || in.active());
        return get(userId, id);
    }

    @Transactional
    public QuestionDef update(UUID userId, UUID id, QuestionInput in) {
        get(userId, id);
        var v = check(in);
        jdbc.update("update closing_questions set topic=?, prompt=?, qtype=?, choices=?, positive_rule=?, threshold=?, positive_values=?, active=? where id=? and user_id=?",
                v.topic, v.prompt, v.type, String.join("\n", v.choices), v.rule, v.threshold, String.join("\n", v.positive),
                in.active() == null || in.active(), id, userId);
        return get(userId, id);
    }

    @Transactional
    public void delete(UUID userId, UUID id) {
        if (jdbc.update("delete from closing_questions where id = ? and user_id = ?", id, userId) == 0)
            throw ApiException.notFound("question", "Question not found");
    }

    private QuestionDef get(UUID userId, UUID id) {
        return jdbc.query("select * from closing_questions where id = ? and user_id = ?", this::map, id, userId).stream().findFirst()
                .orElseThrow(() -> ApiException.notFound("question", "Question not found"));
    }

    private record Valid(String topic, String prompt, String type, List<String> choices, String rule, BigDecimal threshold, List<String> positive) {}

    private Valid check(QuestionInput in) {
        try { Topic.valueOf(in.topic()); } catch (Exception e) { throw ApiException.badRequest("validation", "Invalid topic"); }
        String prompt = in.prompt() == null ? "" : in.prompt().trim();
        if (prompt.isEmpty() || prompt.length() > 200) throw ApiException.badRequest("validation", "Invalid prompt");
        List<String> choices = in.choices() == null ? List.of() : in.choices().stream().map(String::trim).filter(x -> !x.isEmpty()).distinct().toList();
        List<String> positive = in.positiveValues() == null ? List.of() : in.positiveValues().stream().map(String::trim).filter(x -> !x.isEmpty()).toList();
        String rule = in.positiveRule() == null ? "NONE" : in.positiveRule();
        ClosingRules.validateDefinition(in.type(), rule, in.threshold(), choices, positive);
        if (!in.type().equals("CHOICE")) choices = List.of();
        return new Valid(in.topic(), prompt, in.type(), choices, rule, rule.equals("GTE") ? in.threshold() : null, rule.equals("IN") ? positive : List.of());
    }

    private void insert(UUID id, UUID userId, Valid v, int pos, boolean active) {
        jdbc.update("insert into closing_questions (id, user_id, topic, prompt, qtype, choices, positive_rule, threshold, positive_values, position, active) values (?,?,?,?,?,?,?,?,?,?,?)",
                id, userId, v.topic, v.prompt, v.type, String.join("\n", v.choices), v.rule, v.threshold, String.join("\n", v.positive), pos, active);
    }

    private void seed(UUID userId, String lang) {
        boolean pt = !"en".equals(lang);
        String[][] d = {
            {"ROUTINE", "YESNO", "YES", pt ? "Você cumpriu seus hábitos de hoje?" : "Did you keep your habits today?"},
            {"ROUTINE", "YESNO", "NONE", pt ? "Algum imprevisto adiou suas tarefas?" : "Did something unexpected postpone your tasks?"},
            {"ROUTINE", "SCALE", "NONE", pt ? "Como estava sua energia? (1 a 5)" : "How was your energy? (1 to 5)"},
            {"FINANCE", "YESNO", "YES", pt ? "Você registrou seus gastos de hoje?" : "Did you log today's spending?"},
            {"FINANCE", "YESNO", "YES", pt ? "Ficou dentro do planejado?" : "Did you stay within plan?"},
            {"FINANCE", "NUMBER", "GTE", pt ? "Quanto você guardou hoje?" : "How much did you save today?"},
            {"TRAINING", "YESNO", "YES", pt ? "Você treinou hoje?" : "Did you train today?"},
            {"TRAINING", "YESNO", "YES", pt ? "Cumpriu a carga prevista?" : "Did you hit the planned load?"},
            {"TRAINING", "SCALE", "NONE", pt ? "Como foram seu sono e recuperação? (1 a 5)" : "How were your sleep and recovery? (1 to 5)"},
            {"BJJ", "YESNO", "YES", pt ? "Você foi à aula de jiu-jitsu?" : "Did you go to jiu-jitsu class?"},
            {"BJJ", "TEXT", "NONE", pt ? "O que você aprendeu hoje?" : "What did you learn today?"},
            {"BJJ", "SCALE", "NONE", pt ? "Como foi o sparring? (1 a 5)" : "How was sparring? (1 to 5)"},
        };
        Map<String, Integer> pos = new HashMap<>();
        for (String[] q : d) {
            BigDecimal th = q[2].equals("GTE") ? new BigDecimal("0.01") : null;
            insert(UUID.randomUUID(), userId, new Valid(q[0], q[3], q[1], List.of(), q[2], th, List.of()), pos.merge(q[0], 1, Integer::sum) - 1, true);
        }
    }

    /* ---------------- pending ---------------- */
    @Transactional
    public List<DayPending> pending(UUID userId, Instant now) {
        ensureSeeded(userId);
        UserSettings s = cfg(userId);
        ZoneId zone = ZoneId.of(s.getTimezone());
        LocalDate today = today(s, now);
        boolean due = DayCalendar.closingDue(now, zone, s.getClosingTime());
        LocalDate joined = jdbc.queryForObject("select created_at from users where id = ?", java.sql.Timestamp.class, userId).toInstant().atZone(zone).toLocalDate();
        LocalDate floor = joined.isAfter(today.minusDays(LOOKBACK_DAYS)) ? joined : today.minusDays(LOOKBACK_DAYS);

        var questions = jdbc.query("select * from closing_questions where user_id = ? and active order by position, created_at", this::map, userId);
        Map<String, List<QuestionDef>> byTopic = new LinkedHashMap<>();
        for (var q : questions) byTopic.computeIfAbsent(q.topic(), k -> new ArrayList<>()).add(q);
        Map<String, LocalDate> firstDay = new HashMap<>();
        jdbc.query("select topic, min(created_at) c from closing_questions where user_id = ? group by topic", rs -> {
            firstDay.put(rs.getString("topic"), rs.getTimestamp("c").toInstant().atZone(zone).toLocalDate());
        }, userId);
        Set<String> done = new HashSet<>();
        jdbc.query("select day, topic from daily_closings where user_id = ? and day >= ?", rs -> {
            done.add(rs.getDate("day").toLocalDate() + "|" + rs.getString("topic"));
        }, userId, java.sql.Date.valueOf(floor));

        List<DayPending> out = new ArrayList<>();
        LocalDate last = due ? today : today.minusDays(1);
        for (LocalDate d = floor; !d.isAfter(last); d = d.plusDays(1)) {
            List<TopicPending> topics = new ArrayList<>();
            for (Topic t : Topic.values()) {
                var qs = byTopic.get(t.name());
                if (qs == null) continue;
                LocalDate from = firstDay.getOrDefault(t.name(), d);
                if (d.isBefore(from)) continue;
                if (done.contains(d + "|" + t.name())) continue;
                List<QuestionView> views = new ArrayList<>(qs.stream().map(q -> new QuestionView(q.id(), q.prompt(), q.type(), q.choices())).toList());
                if (t == Topic.ROUTINE) {
                    // each habit not yet checked in that day becomes its own yes/no question
                    boolean en = "en".equals(s.getLanguage());
                    for (var h : routine.pendingHabits(userId, d)) views.add(new QuestionView(h.habitId(), (en ? "Did you do: " : "Você fez: ") + h.name() + "?", "YESNO", List.of()));
                }
                topics.add(new TopicPending(t.name(), views));
            }
            if (!topics.isEmpty()) out.add(new DayPending(d.toString(), d.equals(today), DayCalendar.overdueDays(d, today), topics));
        }
        return out; // oldest first
    }

    /* ---------------- submit ---------------- */
    @Transactional
    public Result submit(UUID userId, LocalDate day, String topicName, List<Answer> answers, Instant now) {
        Topic topic;
        try { topic = Topic.valueOf(topicName); } catch (Exception e) { throw ApiException.badRequest("validation", "Invalid topic"); }
        boolean isPending = pending(userId, now).stream().anyMatch(p -> p.day().equals(day.toString())
                && p.topics().stream().anyMatch(t -> t.topic().equals(topicName)));
        if (!isPending) throw ApiException.conflict("not_pending", "This topic is not pending");

        var defs = new HashMap<UUID, QuestionDef>();
        for (var q : jdbc.query("select * from closing_questions where user_id = ? and topic = ? and active", this::map, userId, topicName)) defs.put(q.id(), q);
        Map<UUID, String> given = new HashMap<>();
        Map<UUID, String> habitAnswers = new HashMap<>();
        Set<UUID> habitIds = new HashSet<>();
        if (topic == Topic.ROUTINE) for (var h : routine.pendingHabits(userId, day)) habitIds.add(h.habitId());
        for (var a : answers == null ? List.<Answer>of() : answers) {
            if (a.questionId() != null && habitIds.contains(a.questionId())) { habitAnswers.put(a.questionId(), ClosingRules.normalize("YESNO", List.of(), a.value())); continue; }
            if (a.questionId() == null || !defs.containsKey(a.questionId())) throw ApiException.badRequest("validation", "Unknown question");
            given.put(a.questionId(), a.value());
        }
        int positives = 0;
        for (var e : habitAnswers.entrySet()) {
            if ("yes".equals(e.getValue())) { positives++; routine.markDoneFromClosing(userId, e.getKey(), day); }
        }
        for (var q : defs.values()) {
            String v = ClosingRules.normalize(q.type(), q.choices(), given.get(q.id()));
            boolean pos = ClosingRules.isPositive(q.positiveRule(), q.threshold(), q.positiveValues(), v);
            if (pos) positives++;
            jdbc.update("insert into closing_answers (user_id, day, question_id, value, positive) values (?,?,?,?,?) on conflict (user_id, day, question_id) do update set value = excluded.value, positive = excluded.positive",
                    userId, java.sql.Date.valueOf(day), q.id(), v, pos);
        }
        if (topic == Topic.TRAINING) {
            // the first yes/no question of the topic is "did you train?": a yes records a simple session for that day
            defs.values().stream().filter(q -> q.type().equals("YESNO")).min(Comparator.comparingInt(QuestionDef::position))
                .filter(q -> "yes".equals(ClosingRules.normalize("YESNO", List.of(), given.get(q.id()))))
                .ifPresent(q -> training.markTrainedFromClosing(userId, day));
        }
        int tokens = 0, xp = 0;
        if (positives > 0) {
            var r = gamification.award(userId, topic.module(), ClosingRules.tokensFor(positives), ClosingRules.xpFor(positives),
                    "closing:" + topicName, day);
            tokens = r.tokens(); xp = r.xp();
        }
        jdbc.update("insert into daily_closings (user_id, day, topic, tokens, xp) values (?,?,?,?,?)", userId, java.sql.Date.valueOf(day), topicName, tokens, xp);
        achievements.invalidate(userId); // the next summary re-checks right away
        return new Result(tokens, xp, positives > 0);
    }

    /* ---------------- tick: penalties for old pending days ---------------- */
    @Transactional
    public int applyPenalties(Instant now) {
        int applied = 0;
        for (UUID userId : jdbc.queryForList("select user_id from user_settings where onboarded", UUID.class)) {
            UserSettings s = cfg(userId);
            LocalDate today = today(s, now);
            int budget = gamification.dailyPenaltyCap(userId); // whole-day ceiling across all topics and days
            for (var day : pending(userId, now)) {
                if (day.isToday() || day.overdueDays() <= 0) continue;
                for (var t : day.topics()) {
                    int already = jdbc.update("insert into closing_penalty_log (user_id, day, topic, applied_on) values (?,?,?,?) on conflict do nothing",
                            userId, java.sql.Date.valueOf(day.day()), t.topic(), java.sql.Date.valueOf(today));
                    if (already == 0 || budget <= 0) continue;
                    var r = gamification.penalize(userId, Topic.valueOf(t.topic()).module(), day.overdueDays(), "closing-pending:" + t.topic(), today, budget);
                    budget += r.tokens(); // r.tokens() is negative
                    if (r.tokens() != 0) applied++;
                }
            }
        }
        return applied;
    }

    /** Users who should get a reminder now: closing time reached and something is pending today. */
    @Transactional
    public List<UUID> usersToRemind(Instant now) {
        List<UUID> out = new ArrayList<>();
        for (UUID userId : jdbc.queryForList("select user_id from user_settings where onboarded", UUID.class)) {
            UserSettings s = cfg(userId);
            LocalDate today = today(s, now);
            Integer sent = jdbc.queryForObject("select count(*) from closing_push_log where user_id = ? and day = ?", Integer.class, userId, java.sql.Date.valueOf(today));
            if (sent != null && sent > 0) continue;
            if (pending(userId, now).stream().anyMatch(DayPending::isToday)) out.add(userId);
        }
        return out;
    }

    @Transactional
    public void markReminded(UUID userId, Instant now) {
        jdbc.update("insert into closing_push_log (user_id, day) values (?,?) on conflict do nothing", userId, java.sql.Date.valueOf(today(cfg(userId), now)));
    }

    /** Static text only (no user content), in the user's language. */
    public String reminderPayload(UUID userId) {
        boolean en = "en".equals(cfg(userId).getLanguage());
        return en ? "{\"title\":\"Zimbro\",\"body\":\"Time to close your day.\",\"url\":\"/fechamento\"}"
                  : "{\"title\":\"Zimbro\",\"body\":\"Hora de fechar o seu dia.\",\"url\":\"/fechamento\"}";
    }
}
