package app.zimbro.calendar;

import static org.junit.jupiter.api.Assertions.*;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import org.junit.jupiter.api.Test;

class DayCalendarTest {

    private static final ZoneId SP = ZoneId.of("America/Sao_Paulo"); // UTC-3, no DST since 2019

    @Test
    void usesUserTimezoneNotUtc() {
        // 01:30 UTC on the 10th is still 22:30 on the 9th in Sao Paulo
        Instant now = Instant.parse("2026-03-10T01:30:00Z");
        assertEquals(LocalDate.of(2026, 3, 9), DayCalendar.today(now, SP, LocalTime.MIDNIGHT));
    }

    @Test
    void customDayStartKeepsLateNightInPreviousDay() {
        // 02:00 local on the 10th with day starting at 04:00 still belongs to the 9th
        Instant now = Instant.parse("2026-03-10T05:00:00Z");
        assertEquals(LocalDate.of(2026, 3, 9), DayCalendar.today(now, SP, LocalTime.of(4, 0)));
        Instant later = Instant.parse("2026-03-10T08:00:00Z"); // 05:00 local
        assertEquals(LocalDate.of(2026, 3, 10), DayCalendar.today(later, SP, LocalTime.of(4, 0)));
    }

    @Test
    void overdueDaysNeverNegative() {
        LocalDate today = LocalDate.of(2026, 3, 10);
        assertEquals(0, DayCalendar.overdueDays(LocalDate.of(2026, 3, 12), today));
        assertEquals(0, DayCalendar.overdueDays(today, today));
        assertEquals(3, DayCalendar.overdueDays(LocalDate.of(2026, 3, 7), today));
    }

    @Test
    void weekStartIsMonday() {
        assertEquals(LocalDate.of(2026, 3, 9), DayCalendar.weekStart(LocalDate.of(2026, 3, 15))); // Sunday
        assertEquals(LocalDate.of(2026, 3, 9), DayCalendar.weekStart(LocalDate.of(2026, 3, 9)));
    }

    @Test
    void closingDueFollowsUserClock() {
        Instant now = Instant.parse("2026-03-10T00:45:00Z"); // 21:45 local
        assertTrue(DayCalendar.closingDue(now, SP, LocalTime.of(21, 30)));
        assertFalse(DayCalendar.closingDue(now, SP, LocalTime.of(22, 0)));
    }

    @Test
    void weekendDetection() {
        assertTrue(DayCalendar.isWeekend(LocalDate.of(2026, 3, 14)));
        assertFalse(DayCalendar.isWeekend(LocalDate.of(2026, 3, 13)));
    }
}
