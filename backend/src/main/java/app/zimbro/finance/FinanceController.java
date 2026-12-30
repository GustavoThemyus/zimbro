package app.zimbro.finance;

import app.zimbro.config.CurrentUser;
import app.zimbro.finance.FinanceService.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/finance")
public class FinanceController {
    private final FinanceService svc;
    public FinanceController(FinanceService svc) { this.svc = svc; }

    public record ArchiveBody(AccountInput account, Boolean archived) {}
    public record ContributeBody(BigDecimal amount) {}
    public record ImportPreviewBody(UUID accountId, String text) {}
    public record ImportConfirmBody(UUID accountId, List<ImportItem> items) {}

    @GetMapping("/month") public MonthRules.Period month(@AuthenticationPrincipal Jwt j, @RequestParam(required = false) String month) { return svc.period(CurrentUser.id(j), month, Instant.now()); }
    @GetMapping("/month-rule") public FinancialMonth.Setting monthRule(@AuthenticationPrincipal Jwt j) { return svc.monthSetting(CurrentUser.id(j), Instant.now()); }
    @PutMapping("/month-rule") public FinancialMonth.Setting saveMonthRule(@AuthenticationPrincipal Jwt j, @RequestBody FinancialMonth.SettingInput in) { return svc.saveMonthSetting(CurrentUser.id(j), in, Instant.now()); }
    @GetMapping("/summary") public Summary summary(@AuthenticationPrincipal Jwt j) { return svc.summary(CurrentUser.id(j), Instant.now()); }

    @GetMapping("/accounts") public List<Account> accounts(@AuthenticationPrincipal Jwt j) { return svc.accounts(CurrentUser.id(j)); }
    @PostMapping("/accounts") @ResponseStatus(HttpStatus.CREATED) public Account createAccount(@AuthenticationPrincipal Jwt j, @RequestBody AccountInput in) { return svc.createAccount(CurrentUser.id(j), in); }
    @PutMapping("/accounts/{id}") public Account updateAccount(@AuthenticationPrincipal Jwt j, @PathVariable UUID id, @RequestBody ArchiveBody b) { return svc.updateAccount(CurrentUser.id(j), id, b.account(), b.archived()); }
    @DeleteMapping("/accounts/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void deleteAccount(@AuthenticationPrincipal Jwt j, @PathVariable UUID id) { svc.deleteAccount(CurrentUser.id(j), id); }

    @PutMapping("/budget") @ResponseStatus(HttpStatus.NO_CONTENT) public void setBudget(@AuthenticationPrincipal Jwt j, @RequestBody FinanceService.BudgetInput in) { svc.setBudget(CurrentUser.id(j), in); }
    @GetMapping("/categories") public List<Category> categories(@AuthenticationPrincipal Jwt j) { return svc.categories(CurrentUser.id(j)); }
    @PostMapping("/categories") @ResponseStatus(HttpStatus.CREATED) public Category createCategory(@AuthenticationPrincipal Jwt j, @RequestBody CategoryInput in) { return svc.createCategory(CurrentUser.id(j), in); }
    @PutMapping("/categories/{id}") public Category updateCategory(@AuthenticationPrincipal Jwt j, @PathVariable UUID id, @RequestBody CategoryInput in) { return svc.updateCategory(CurrentUser.id(j), id, in); }
    @DeleteMapping("/categories/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void deleteCategory(@AuthenticationPrincipal Jwt j, @PathVariable UUID id) { svc.deleteCategory(CurrentUser.id(j), id); }

    @GetMapping("/transactions")
    public List<Tx> transactions(@AuthenticationPrincipal Jwt j, @RequestParam(required = false) String month, @RequestParam(required = false) UUID accountId,
                                 @RequestParam(required = false) String category, @RequestParam(required = false) String kind) {
        return svc.transactions(CurrentUser.id(j), month, accountId, category, kind, Instant.now());
    }
    @PostMapping("/transactions") @ResponseStatus(HttpStatus.CREATED) public TxResult createTx(@AuthenticationPrincipal Jwt j, @RequestBody TxInput in) { return svc.createTx(CurrentUser.id(j), in, Instant.now()); }
    @PutMapping("/transactions/{id}") public Tx updateTx(@AuthenticationPrincipal Jwt j, @PathVariable UUID id, @RequestBody TxInput in) { return svc.updateTx(CurrentUser.id(j), id, in); }
    @DeleteMapping("/transactions/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void deleteTx(@AuthenticationPrincipal Jwt j, @PathVariable UUID id, @RequestParam(defaultValue = "false") boolean only) { svc.deleteTx(CurrentUser.id(j), id, only); }

    @GetMapping("/goals") public List<Goal> goals(@AuthenticationPrincipal Jwt j) { return svc.goals(CurrentUser.id(j)); }
    @PostMapping("/goals") @ResponseStatus(HttpStatus.CREATED) public Goal createGoal(@AuthenticationPrincipal Jwt j, @RequestBody GoalInput in) { return svc.createGoal(CurrentUser.id(j), in); }
    @PutMapping("/goals/{id}") public Goal updateGoal(@AuthenticationPrincipal Jwt j, @PathVariable UUID id, @RequestBody GoalInput in) { return svc.updateGoal(CurrentUser.id(j), id, in); }
    @DeleteMapping("/goals/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void deleteGoal(@AuthenticationPrincipal Jwt j, @PathVariable UUID id) { svc.deleteGoal(CurrentUser.id(j), id); }
    @PutMapping(value = "/goals/{id}/image", consumes = { "image/webp", "image/jpeg", "image/png" })
    public Goal uploadGoalImage(@AuthenticationPrincipal Jwt j, @PathVariable UUID id, @RequestBody byte[] bytes) { return svc.uploadGoalImage(CurrentUser.id(j), id, bytes); }
    @GetMapping("/goals/{id}/image")
    public org.springframework.http.ResponseEntity<byte[]> goalImage(@AuthenticationPrincipal Jwt j, @PathVariable UUID id) {
        var img = svc.goalImage(CurrentUser.id(j), id);
        // the app asks with ?v=<imageVersion>, so a new picture is a new address
        return org.springframework.http.ResponseEntity.ok().contentType(org.springframework.http.MediaType.parseMediaType(img.mime()))
            .cacheControl(org.springframework.http.CacheControl.maxAge(java.time.Duration.ofDays(365)).cachePrivate()).body(img.bytes());
    }
    public record HabitIds(List<UUID> ids) {}
    @PutMapping("/goals/{id}/habits") public Goal linkGoalHabits(@AuthenticationPrincipal Jwt j, @PathVariable UUID id, @RequestBody HabitIds b) { return svc.linkGoalHabits(CurrentUser.id(j), id, b.ids()); }
    @PostMapping("/goals/{id}/withdraw") public ContributeResult withdraw(@AuthenticationPrincipal Jwt j, @PathVariable UUID id, @RequestBody ContributeBody b) { return svc.withdraw(CurrentUser.id(j), id, b.amount(), Instant.now()); }
    @PostMapping("/goals/{id}/contribute") public ContributeResult contribute(@AuthenticationPrincipal Jwt j, @PathVariable UUID id, @RequestBody ContributeBody b) { return svc.contribute(CurrentUser.id(j), id, b.amount(), Instant.now()); }

    @GetMapping("/recurrences") public List<Recurrence> recurrences(@AuthenticationPrincipal Jwt j) { return svc.recurrences(CurrentUser.id(j)); }
    @PostMapping("/recurrences") @ResponseStatus(HttpStatus.CREATED) public Recurrence createRecurrence(@AuthenticationPrincipal Jwt j, @RequestBody RecurrenceInput in) { return svc.createRecurrence(CurrentUser.id(j), in, Instant.now()); }
    public record On(boolean on) {}
    @PutMapping("/recurrences/{id}") public Recurrence updateRecurrence(@AuthenticationPrincipal Jwt j, @PathVariable UUID id, @RequestBody RecurrenceInput in) { return svc.updateRecurrence(CurrentUser.id(j), id, in, Instant.now()); }
    @PostMapping("/recurrences/{id}/active") public Recurrence setRecurrenceActive(@AuthenticationPrincipal Jwt j, @PathVariable UUID id, @RequestBody On in) { return svc.setRecurrenceActive(CurrentUser.id(j), id, in.on(), Instant.now()); }
    @PutMapping(value = "/recurrences/{id}/logo", consumes = { "image/webp", "image/jpeg", "image/png" })
    public Recurrence uploadLogo(@AuthenticationPrincipal Jwt j, @PathVariable UUID id, @RequestBody byte[] bytes) { return svc.uploadLogo(CurrentUser.id(j), id, bytes); }
    @DeleteMapping("/recurrences/{id}/logo") @ResponseStatus(HttpStatus.NO_CONTENT) public void deleteLogo(@AuthenticationPrincipal Jwt j, @PathVariable UUID id) { svc.deleteLogo(CurrentUser.id(j), id); }
    @GetMapping("/recurrences/{id}/logo")
    public org.springframework.http.ResponseEntity<byte[]> logo(@AuthenticationPrincipal Jwt j, @PathVariable UUID id) {
        var l = svc.logo(CurrentUser.id(j), id);
        // asked with ?v=<logoVersion>, so a new logo is a new address
        return org.springframework.http.ResponseEntity.ok().contentType(org.springframework.http.MediaType.parseMediaType(l.mime()))
            .cacheControl(org.springframework.http.CacheControl.maxAge(java.time.Duration.ofDays(365)).cachePrivate()).body(l.bytes());
    }
    @DeleteMapping("/recurrences/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void deleteRecurrence(@AuthenticationPrincipal Jwt j, @PathVariable UUID id) { svc.deleteRecurrence(CurrentUser.id(j), id); }

    @PostMapping("/import/preview") public List<ImportRow> preview(@AuthenticationPrincipal Jwt j, @RequestBody ImportPreviewBody b) { return svc.importPreview(CurrentUser.id(j), b.accountId(), b.text()); }
    @PostMapping("/import/confirm") public Map<String, Integer> confirm(@AuthenticationPrincipal Jwt j, @RequestBody ImportConfirmBody b) { return Map.of("imported", svc.importConfirm(CurrentUser.id(j), b.accountId(), b.items())); }
}
