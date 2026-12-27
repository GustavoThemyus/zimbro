package app.zimbro.finance;

import app.zimbro.config.CurrentUser;
import app.zimbro.finance.CardService.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/finance")
public class CardController {
    private final CardService cards;
    private final FinanceService finance;
    public CardController(CardService cards, FinanceService finance) { this.cards = cards; this.finance = finance; }

    public record AmountBody(BigDecimal amount) {}

    @GetMapping("/cards") public List<Card> list(@AuthenticationPrincipal Jwt j) { return cards.cards(CurrentUser.id(j), Instant.now()); }
    @PostMapping("/cards") @ResponseStatus(HttpStatus.CREATED) public Card create(@AuthenticationPrincipal Jwt j, @RequestBody CardInput in) { return cards.create(CurrentUser.id(j), in, Instant.now()); }
    @PutMapping("/cards/{id}") public Card update(@AuthenticationPrincipal Jwt j, @PathVariable UUID id, @RequestBody CardInput in) { return cards.update(CurrentUser.id(j), id, in, Instant.now()); }
    @DeleteMapping("/cards/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void delete(@AuthenticationPrincipal Jwt j, @PathVariable UUID id) { cards.delete(CurrentUser.id(j), id, Instant.now()); }
    @PostMapping("/cards/{id}/topup") public Card topUp(@AuthenticationPrincipal Jwt j, @PathVariable UUID id, @RequestBody AmountBody b) { return cards.topUp(CurrentUser.id(j), id, b.amount(), Instant.now()); }

    /** invoice: a given invoice id; without it, the one today's purchases go into. */
    @GetMapping("/cards/{id}/invoice")
    public InvoiceDetail invoice(@AuthenticationPrincipal Jwt j, @PathVariable UUID id, @RequestParam(required = false) UUID invoice) {
        UUID u = CurrentUser.id(j);
        return cards.invoiceDetail(u, id, invoice, Instant.now(), (inv) -> finance.invoiceEntries(u, inv));
    }
    @PostMapping("/invoices/{id}/pay") public Invoice pay(@AuthenticationPrincipal Jwt j, @PathVariable UUID id) { return cards.pay(CurrentUser.id(j), id, Instant.now()); }
    @DeleteMapping("/invoices/{id}/pay") public Invoice unpay(@AuthenticationPrincipal Jwt j, @PathVariable UUID id) { return cards.unpay(CurrentUser.id(j), id, Instant.now()); }
}
