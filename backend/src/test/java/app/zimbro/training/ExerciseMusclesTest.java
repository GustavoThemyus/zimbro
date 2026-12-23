package app.zimbro.training;

import static org.junit.jupiter.api.Assertions.*;

import java.util.List;
import org.junit.jupiter.api.Test;

class ExerciseMusclesTest {
    static List<String> p(String name) { return ExerciseMuscles.guess(name).primary(); }

    @Test void portugueseAndEnglishWithOrWithoutAccents() {
        assertEquals(List.of("chest"), p("Supino reto"));
        assertEquals(List.of("chest"), p("Bench press"));
        assertEquals(List.of("triceps"), p("Tríceps testa"));
        assertEquals(List.of("triceps"), p("Triceps corda"));
        assertEquals(List.of("calves"), p("Panturrilha em pé"));
        assertEquals(List.of("lats"), p("Puxada alta"));
    }

    @Test void specificRulesWinOverGeneralOnes() {
        assertEquals(List.of("chest", "delts_front"), p("Supino inclinado com halteres"));
        assertEquals(List.of("hamstrings"), p("Leg curl"), "leg curl is not a biceps curl");
        assertEquals(List.of("biceps"), p("Rosca direta"));
        assertEquals(List.of("biceps", "forearms"), p("Rosca martelo"));
        assertEquals(List.of("delts_side", "traps"), p("Remada alta"));
        assertEquals(List.of("lats", "upper_back"), p("Remada curvada"));
        assertEquals(List.of("hamstrings", "glutes"), p("Stiff"));
        assertEquals(List.of("delts_rear"), p("Crucifixo inverso"));
        assertEquals(List.of("glutes"), p("Coice na polia"));
        assertEquals(List.of("triceps"), p("Tríceps coice"));
    }

    @Test void wordsStartAtABoundary() {
        assertTrue(ExerciseMuscles.guess("Arrow").isEmpty(), "'row' inside a word does not count");
        assertTrue(ExerciseMuscles.guess("Meditação").isEmpty());
    }

    @Test void encodeDecodeAndCleaning() {
        var m = ExerciseMuscles.Muscles.of(List.of("chest", "chest", "wings"), List.of("chest", "triceps"));
        assertEquals(List.of("chest"), m.primary());
        assertEquals(List.of("triceps"), m.secondary(), "primary wins, unknown codes dropped");
        assertEquals(m, ExerciseMuscles.Muscles.decode(m.encode()));
        assertTrue(ExerciseMuscles.Muscles.decode(null).isEmpty());
    }

    @Test void everyCodeHasAGroup() {
        for (String c : ExerciseMuscles.CODES) assertNotNull(ExerciseMuscles.GROUP.get(c), c);
    }
}
