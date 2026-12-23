package app.zimbro.routine;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

/** When an appointment shows up and when its reminder goes out. Pure, so it is unit-testable. */
public final class AppointmentRules {
    private AppointmentRules() {}

    public static final int TOKENS = 2, XP = 3; // something you usually have to do anyway: a small reward

    public static boolean onWeekday(String weekdays, LocalDate day) { return weekdays.charAt(day.getDayOfWeek().getValue() - 1) == '1'; }

    /** Shows on `day`: a one-off on its date; a repeating one on its weekdays from its start until it is done. */
    public static boolean occursOn(LocalDate start, String repeat, LocalDate doneOn, LocalDate day) {
        if (doneOn != null || day.isBefore(start)) return false;
        return repeat == null ? day.equals(start) : onWeekday(repeat, day);
    }

    /** A one-off whose date has passed and is still open. Repeating ones never fall behind: they come back. */
    public static boolean overdue(LocalDate start, String repeat, LocalDate doneOn, LocalDate today) {
        return doneOn == null && repeat == null && start.isBefore(today);
    }

    /** First day on or after `from` when it shows, or null (done, or a one-off already past). */
    public static LocalDate next(LocalDate start, String repeat, LocalDate doneOn, LocalDate from) {
        if (doneOn != null) return null;
        if (repeat == null) return start.isBefore(from) ? null : start;
        LocalDate d = start.isAfter(from) ? start : from;
        for (int i = 0; i < 7; i++, d = d.plusDays(1)) if (onWeekday(repeat, d)) return d;
        return null;
    }

    /** Moment the reminder is due on an occurrence day: the time minus the lead, or 08:00 without a time. Never before that day starts. */
    public static LocalDateTime reminderAt(LocalDate day, LocalTime at, int minutesBefore) {
        if (at == null) return day.atTime(8, 0);
        LocalDateTime t = day.atTime(at).minusMinutes(minutesBefore);
        return t.isBefore(day.atStartOfDay()) ? day.atStartOfDay() : t;
    }
}
