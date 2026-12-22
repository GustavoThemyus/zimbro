package app.zimbro.calendar;

import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.temporal.ChronoUnit;
import java.time.temporal.TemporalAdjusters;

/**
 * "A day" belongs to the user: it follows their timezone and their own day-start
 * (someone who trains late may want the day to roll over at 04:00).
 */
public final class DayCalendar {

    private DayCalendar() {}

    public static LocalDate today(Instant now, ZoneId zone, LocalTime dayStart) {
        ZonedDateTime local = now.atZone(zone);
        LocalDate date = local.toLocalDate();
        return local.toLocalTime().isBefore(dayStart) ? date.minusDays(1) : date;
    }

    public static long daysBetween(LocalDate from, LocalDate to) {
        return ChronoUnit.DAYS.between(from, to);
    }

    /** Days a pending item has been waiting; 0 if due today or in the future. */
    public static int overdueDays(LocalDate due, LocalDate today) {
        return (int) Math.max(0, daysBetween(due, today));
    }

    public static LocalDate weekStart(LocalDate date) {
        return date.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
    }

    public static boolean isWeekend(LocalDate date) {
        DayOfWeek d = date.getDayOfWeek();
        return d == DayOfWeek.SATURDAY || d == DayOfWeek.SUNDAY;
    }

    /** True once the user's closing time has been reached for the current user-day. */
    public static boolean closingDue(Instant now, ZoneId zone, LocalTime closingTime) {
        return !now.atZone(zone).toLocalTime().isBefore(closingTime);
    }
}
