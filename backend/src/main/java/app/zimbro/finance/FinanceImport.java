package app.zimbro.finance;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Parses bank statements (CSV or OFX) into rows. Nothing is saved here: the user reviews the rows first. */
public final class FinanceImport {
    private FinanceImport() {}

    public record Row(LocalDate date, String description, BigDecimal amount, String externalId) {}
    public static final int MAX_ROWS = 2000;

    public static List<Row> parse(String text) {
        if (text == null || text.isBlank()) return List.of();
        List<Row> rows = text.toUpperCase(Locale.ROOT).contains("<STMTTRN>") ? parseOfx(text) : parseCsv(text);
        if (rows.size() > MAX_ROWS) throw new IllegalArgumentException("Too many rows (max " + MAX_ROWS + ")");
        return rows;
    }

    /* ---------- OFX ---------- */
    private static final Pattern BLOCK = Pattern.compile("<STMTTRN>(.*?)(?:</STMTTRN>|(?=<STMTTRN>)|$)", Pattern.DOTALL | Pattern.CASE_INSENSITIVE);

    static List<Row> parseOfx(String text) {
        List<Row> out = new ArrayList<>();
        Matcher m = BLOCK.matcher(text);
        while (m.find()) {
            String b = m.group(1);
            String date = tag(b, "DTPOSTED"), amt = tag(b, "TRNAMT");
            if (date == null || amt == null || date.length() < 8) continue;
            String memo = Optional.ofNullable(tag(b, "MEMO")).orElse(Optional.ofNullable(tag(b, "NAME")).orElse(""));
            try {
                out.add(new Row(LocalDate.parse(date.substring(0, 8), DateTimeFormatter.BASIC_ISO_DATE), memo.trim(), parseAmount(amt), tag(b, "FITID")));
            } catch (RuntimeException ignored) { /* skip malformed line */ }
        }
        return out;
    }

    private static String tag(String block, String name) {
        Matcher m = Pattern.compile("<" + name + ">([^<\\r\\n]*)", Pattern.CASE_INSENSITIVE).matcher(block);
        return m.find() ? m.group(1).trim() : null;
    }

    /* ---------- CSV ---------- */
    static List<Row> parseCsv(String text) {
        List<String> lines = text.replace("\r", "").lines().filter((l) -> !l.isBlank()).toList();
        if (lines.isEmpty()) return List.of();
        char sep = lines.get(0).chars().filter((c) -> c == ';').count() >= lines.get(0).chars().filter((c) -> c == ',').count() && lines.get(0).contains(";") ? ';' : ',';
        List<String> head = split(lines.get(0), sep).stream().map((s) -> s.trim().toLowerCase(Locale.ROOT)).toList();
        int di = find(head, "data", "date"), ai = find(head, "valor", "amount", "value"), ni = find(head, "descri", "histor", "memo", "description", "name", "title");
        int ii = find(head, "identificador", "id", "fitid");
        if (di < 0 || ai < 0) throw new IllegalArgumentException("CSV needs a date column and an amount column");
        List<Row> out = new ArrayList<>();
        for (String line : lines.subList(1, lines.size())) {
            List<String> c = split(line, sep);
            if (c.size() <= Math.max(di, ai)) continue;
            try {
                out.add(new Row(parseDate(c.get(di).trim()), ni >= 0 && ni < c.size() ? c.get(ni).trim() : "", parseAmount(c.get(ai)), ii >= 0 && ii < c.size() ? c.get(ii).trim() : null));
            } catch (RuntimeException ignored) { /* skip malformed line */ }
        }
        return out;
    }

    private static int find(List<String> head, String... keys) {
        for (String k : keys) for (int i = 0; i < head.size(); i++) if (head.get(i).contains(k)) return i;
        return -1;
    }

    private static List<String> split(String line, char sep) {
        List<String> out = new ArrayList<>();
        StringBuilder cur = new StringBuilder();
        boolean quoted = false;
        for (char ch : line.toCharArray()) {
            if (ch == '"') quoted = !quoted;
            else if (ch == sep && !quoted) { out.add(cur.toString()); cur.setLength(0); }
            else cur.append(ch);
        }
        out.add(cur.toString());
        return out;
    }

    static LocalDate parseDate(String s) {
        if (s.matches("\\d{4}-\\d{2}-\\d{2}.*")) return LocalDate.parse(s.substring(0, 10));
        if (s.matches("\\d{2}/\\d{2}/\\d{4}.*")) return LocalDate.parse(s.substring(0, 10), DateTimeFormatter.ofPattern("dd/MM/yyyy"));
        throw new IllegalArgumentException("Unknown date " + s);
    }

    /** Accepts "1234.56", "1.234,56", "-R$ 12,30", "(12.00)". */
    static BigDecimal parseAmount(String raw) {
        String s = raw.trim().replace("R$", "").replace("$", "").replace("€", "").replace(" ", "").replace(" ", "");
        boolean negative = s.startsWith("(") && s.endsWith(")");
        s = s.replace("(", "").replace(")", "");
        int comma = s.lastIndexOf(','), dot = s.lastIndexOf('.');
        if (comma >= 0 && dot >= 0) s = comma > dot ? s.replace(".", "").replace(',', '.') : s.replace(",", "");
        else if (comma >= 0) s = s.replace(',', '.');
        BigDecimal v = new BigDecimal(s);
        return negative ? v.negate() : v;
    }

    /** Stable id of a statement line, so importing the same file twice never duplicates. */
    public static String hash(UUID accountId, Row r) {
        String key = accountId + "|" + (r.externalId() != null && !r.externalId().isBlank() ? r.externalId() : r.date() + "|" + r.amount().stripTrailingZeros().toPlainString() + "|" + r.description().toLowerCase(Locale.ROOT));
        try {
            byte[] d = MessageDigest.getInstance("SHA-256").digest(key.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(d);
        } catch (Exception e) { throw new IllegalStateException(e); }
    }
}
