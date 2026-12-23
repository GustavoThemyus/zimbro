package app.zimbro.routine;

import static org.junit.jupiter.api.Assertions.*;

import java.time.LocalDate;
import java.time.LocalTime;
import org.junit.jupiter.api.Test;

class AppointmentRulesTest {
    // 2 March 2026 is a Monday
    static LocalDate d(int day) { return LocalDate.of(2026, 3, day); }
    static final String MON_WED_FRI = "1010100";

    @Test void oneOffShowsOnlyOnItsDate() {
        assertTrue(AppointmentRules.occursOn(d(4), null, null, d(4)));
        assertFalse(AppointmentRules.occursOn(d(4), null, null, d(5)));
    }

    @Test void repeatingShowsOnItsWeekdaysFromTheStartUntilDone() {
        assertFalse(AppointmentRules.occursOn(d(4), MON_WED_FRI, null, d(2)), "before the start");
        assertTrue(AppointmentRules.occursOn(d(4), MON_WED_FRI, null, d(4)));
        assertFalse(AppointmentRules.occursOn(d(4), MON_WED_FRI, null, d(5)), "Thursday");
        assertTrue(AppointmentRules.occursOn(d(4), MON_WED_FRI, null, d(9)), "next Monday");
        assertFalse(AppointmentRules.occursOn(d(4), MON_WED_FRI, d(6), d(9)), "done ends it for good");
    }

    @Test void onlyOneOffsFallBehind() {
        assertTrue(AppointmentRules.overdue(d(2), null, null, d(4)));
        assertFalse(AppointmentRules.overdue(d(2), MON_WED_FRI, null, d(4)));
        assertFalse(AppointmentRules.overdue(d(2), null, d(3), d(4)));
    }

    @Test void nextOccurrence() {
        assertEquals(d(6), AppointmentRules.next(d(4), MON_WED_FRI, null, d(5)));
        assertNull(AppointmentRules.next(d(2), null, null, d(4)));
        assertEquals(d(10), AppointmentRules.next(d(10), null, null, d(4)));
        assertNull(AppointmentRules.next(d(4), MON_WED_FRI, d(5), d(5)));
    }

    @Test void reminderTime() {
        assertEquals(d(4).atTime(13, 30), AppointmentRules.reminderAt(d(4), LocalTime.of(14, 0), 30));
        assertEquals(d(4).atTime(8, 0), AppointmentRules.reminderAt(d(4), null, 30), "no time: morning");
        assertEquals(d(4).atStartOfDay(), AppointmentRules.reminderAt(d(4), LocalTime.of(1, 0), 120), "never before the day starts");
    }
}
