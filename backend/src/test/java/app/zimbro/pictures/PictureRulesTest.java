package app.zimbro.pictures;

import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.api.Test;

class PictureRulesTest {
    @Test void pictureTypeComesFromItsBytes() {
        byte[] jpg = new byte[16]; jpg[0] = (byte) 0xFF; jpg[1] = (byte) 0xD8; jpg[2] = (byte) 0xFF;
        assertEquals("image/jpeg", PictureRules.mime(jpg));
        byte[] png = new byte[16]; png[0] = (byte) 0x89; png[1] = 'P'; png[2] = 'N'; png[3] = 'G';
        assertEquals("image/png", PictureRules.mime(png));
        assertNull(PictureRules.mime("<svg onload=alert(1)>".getBytes()));
        assertNull(PictureRules.mime(new byte[3]));
    }

    @Test void readyKeysCoverEveryTheme() {
        assertEquals(108, PictureRules.READY.size());
        for (String k : new String[] {"jiujitsu-1", "classico-12", "saude-12", "superacao-8"}) assertTrue(PictureRules.READY.contains(k), k);
        assertFalse(PictureRules.READY.contains("../etc/passwd"));
    }
}
