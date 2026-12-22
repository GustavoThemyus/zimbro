package app.zimbro.finance;

import static org.junit.jupiter.api.Assertions.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class FinanceImportTest {
    @Test void parsesBrazilianCsv() {
        var rows = FinanceImport.parse("Data;Descrição;Valor\n05/01/2026;Mercado;-1.234,56\n06/01/2026;Salário;5000,00\n");
        assertEquals(2, rows.size());
        assertEquals(LocalDate.parse("2026-01-05"), rows.get(0).date());
        assertEquals(new BigDecimal("-1234.56"), rows.get(0).amount());
        assertEquals("Salário", rows.get(1).description());
        assertEquals(new BigDecimal("5000.00"), rows.get(1).amount());
    }
    @Test void parsesIsoCsvWithQuotes() {
        var rows = FinanceImport.parse("date,description,amount\n2026-01-05,\"Café, pão\",-12.30\n");
        assertEquals(1, rows.size());
        assertEquals("Café, pão", rows.get(0).description());
        assertEquals(new BigDecimal("-12.30"), rows.get(0).amount());
    }
    @Test void skipsBadLinesButKeepsGoodOnes() {
        var rows = FinanceImport.parse("date,description,amount\nnot-a-date,x,1\n2026-01-05,ok,2\n");
        assertEquals(1, rows.size());
    }
    @Test void csvWithoutAmountColumnIsRejected() {
        assertThrows(IllegalArgumentException.class, () -> FinanceImport.parse("date,description\n2026-01-05,x\n"));
    }
    @Test void parsesOfx() {
        String ofx = "<OFX><BANKTRANLIST><STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20260105120000[-3:BRT]<TRNAMT>-45.90<FITID>A1<MEMO>Padaria</STMTTRN>"
            + "<STMTTRN><TRNTYPE>CREDIT<DTPOSTED>20260106<TRNAMT>100.00<FITID>A2<NAME>Pix recebido</STMTTRN></BANKTRANLIST></OFX>";
        var rows = FinanceImport.parse(ofx);
        assertEquals(2, rows.size());
        assertEquals(LocalDate.parse("2026-01-05"), rows.get(0).date());
        assertEquals(new BigDecimal("-45.90"), rows.get(0).amount());
        assertEquals("A1", rows.get(0).externalId());
        assertEquals("Pix recebido", rows.get(1).description());
    }
    @Test void hashIsStableAndPerAccount() {
        var r = FinanceImport.parse("date,description,amount\n2026-01-05,Mercado,-10\n").get(0);
        UUID a = UUID.randomUUID(), b = UUID.randomUUID();
        assertEquals(FinanceImport.hash(a, r), FinanceImport.hash(a, r));
        assertNotEquals(FinanceImport.hash(a, r), FinanceImport.hash(b, r));
    }
    @Test void tooManyRowsIsRejected() {
        StringBuilder sb = new StringBuilder("date,description,amount\n");
        for (int i = 0; i < FinanceImport.MAX_ROWS + 1; i++) sb.append("2026-01-05,x,1\n");
        assertThrows(IllegalArgumentException.class, () -> FinanceImport.parse(sb.toString()));
    }
}
