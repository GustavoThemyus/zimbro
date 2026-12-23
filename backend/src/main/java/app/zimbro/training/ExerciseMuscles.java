package app.zimbro.training;

import java.text.Normalizer;
import java.util.*;

/**
 * Guesses the muscles an exercise works from its name, in Portuguese or English, without any AI.
 * Rules are checked in order, so the specific ones ("supino inclinado", "leg curl") come before the general ones ("supino", "curl").
 */
public final class ExerciseMuscles {
    private ExerciseMuscles() {}

    public static final List<String> CODES = List.of("chest", "delts_front", "delts_side", "delts_rear", "biceps", "triceps", "forearms", "abs", "obliques",
        "traps", "lats", "upper_back", "lower_back", "glutes", "quads", "hamstrings", "adductors", "calves");

    /** Radar groups: a few axes read better than eighteen. */
    public static final Map<String, String> GROUP = Map.ofEntries(
        Map.entry("chest", "chest"), Map.entry("delts_front", "shoulders"), Map.entry("delts_side", "shoulders"), Map.entry("delts_rear", "shoulders"),
        Map.entry("biceps", "arms"), Map.entry("triceps", "arms"), Map.entry("forearms", "arms"), Map.entry("abs", "core"), Map.entry("obliques", "core"),
        Map.entry("traps", "back"), Map.entry("lats", "back"), Map.entry("upper_back", "back"), Map.entry("lower_back", "back"), Map.entry("glutes", "glutes"),
        Map.entry("quads", "legs"), Map.entry("hamstrings", "legs"), Map.entry("adductors", "legs"), Map.entry("calves", "legs"));

    public record Muscles(List<String> primary, List<String> secondary) {
        public static final Muscles NONE = new Muscles(List.of(), List.of());
        public boolean isEmpty() { return primary.isEmpty() && secondary.isEmpty(); }
        public String encode() { return String.join(",", primary) + "|" + String.join(",", secondary); }
        public static Muscles decode(String s) {
            if (s == null || s.isBlank()) return NONE;
            String[] p = s.split("\\|", -1);
            return new Muscles(split(p[0]), p.length > 1 ? split(p[1]) : List.of());
        }
        private static List<String> split(String s) { return s.isBlank() ? List.of() : List.of(s.split(",")); }
        /** Keeps known codes only, each once, primary winning over secondary. */
        public static Muscles of(Collection<String> primary, Collection<String> secondary) {
            LinkedHashSet<String> p = new LinkedHashSet<>(), sec = new LinkedHashSet<>();
            if (primary != null) for (String c : primary) if (c != null && CODES.contains(c)) p.add(c);
            if (secondary != null) for (String c : secondary) if (c != null && CODES.contains(c) && !p.contains(c)) sec.add(c);
            return new Muscles(List.copyOf(p), List.copyOf(sec));
        }
    }

    private record Rule(String[] words, Muscles muscles) {}
    private static final List<Rule> RULES = new ArrayList<>();
    private static void rule(String words, String primary, String secondary) {
        RULES.add(new Rule(words.split("\\|"), Muscles.of(List.of(primary.split(",")), secondary.isEmpty() ? List.of() : List.of(secondary.split(",")))));
    }
    static {
        // chest and pushing
        rule("supino inclinado|incline bench|incline press|incline dumbbell", "chest,delts_front", "triceps");
        rule("crucifixo inverso|voador inverso|reverse fly|reverse pec|face pull|rear delt|posterior de ombro", "delts_rear", "upper_back,traps");
        rule("crucifixo|fly|flye|peck deck|pec deck|voador|crossover|cross over", "chest", "delts_front");
        rule("supino|bench press|chest press|flexao|push up|push-up|pushup", "chest", "triceps,delts_front");
        rule("paralela|paralelas|dip|mergulho", "triceps,chest", "delts_front");
        // shoulders
        rule("remada alta|upright row", "delts_side,traps", "biceps");
        rule("elevacao lateral|lateral raise|side raise", "delts_side", "traps");
        rule("elevacao frontal|front raise", "delts_front", "delts_side");
        rule("desenvolvimento|overhead press|shoulder press|military|militar|arnold|push press", "delts_front,delts_side", "triceps,traps");
        rule("encolhimento|shrug", "traps", "forearms");
        // back
        rule("pullover|pull over", "lats", "chest,triceps");
        rule("puxada|pulldown|pull down|barra fixa|pull up|pull-up|pullup|chin up|chin-up|chinup", "lats", "biceps,upper_back");
        rule("remada|row|serrote", "lats,upper_back", "biceps,delts_rear");
        rule("terra romeno|stiff|romanian|rdl|bom dia|good morning", "hamstrings,glutes", "lower_back");
        rule("terra|deadlift", "glutes,hamstrings,lower_back", "quads,traps,forearms");
        rule("hiperextensao|extensao lombar|back extension|hyperextension|superman|lombar", "lower_back", "glutes,hamstrings");
        // arms
        rule("triceps|tricep|testa|skull|frances|french press|pushdown|push down|extensao de cotovelo", "triceps", "");
        rule("rosca punho|rosca de punho|wrist curl|antebraco|forearm|farmer|fazendeiro", "forearms", "");
        rule("mesa flexora|cadeira flexora|flexora|leg curl|hamstring curl|nordic|nordico", "hamstrings", "calves");
        rule("rosca martelo|hammer curl|hammer", "biceps,forearms", "");
        rule("rosca|curl|biceps|bicep", "biceps", "forearms");
        // legs and hips
        rule("cadeira extensora|extensora|leg extension", "quads", "");
        rule("agachamento sumo|sumo squat|sumo", "quads,glutes,adductors", "hamstrings");
        rule("agachamento|squat|leg press|hack|afundo|lunge|passada|bulgaro|bulgarian|step up|step-up|avanco|sissy", "quads,glutes", "hamstrings,adductors");
        rule("adutora|aducao|adductor|adutor", "adductors", "");
        rule("elevacao pelvica|hip thrust|ponte|glute bridge|gluteo|glute|abducao|abdutora|abductor|coice|kickback", "glutes", "hamstrings");
        rule("panturrilha|gemeos|calf|calves|soleo", "calves", "");
        rule("kettlebell swing|swing", "glutes,hamstrings", "lower_back,delts_front");
        rule("arranco|snatch|clean|thruster|power clean", "quads,glutes,delts_front", "traps,hamstrings");
        // core
        rule("prancha lateral|side plank|obliquo|oblique|russian twist|woodchop|lenhador", "obliques", "abs");
        rule("abdominal|abdomen|crunch|prancha|plank|elevacao de pernas|leg raise|ab wheel|roda abdominal|sit up|sit-up|abs", "abs", "obliques");
    }

    static String normalize(String s) {
        String n = Normalizer.normalize(s == null ? "" : s, Normalizer.Form.NFD).replaceAll("\\p{M}+", "");
        return " " + n.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", " ").trim() + " ";
    }

    /** The muscles for a name, or NONE when no rule knows it. */
    public static Muscles guess(String name) {
        String n = normalize(name);
        for (Rule r : RULES) for (String w : r.words()) {
            // a word must start at a word boundary ("row" in "seated row", not in "arrow")
            if (n.contains(" " + normalize(w).trim())) return r.muscles();
        }
        return Muscles.NONE;
    }
}
