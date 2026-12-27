package app.zimbro.shop;

import app.zimbro.config.CurrentUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class ShopController {
    private final ShopService service;

    public ShopController(ShopService service) { this.service = service; }

    public record EquipIn(String title, String frame, boolean effects, java.util.List<String> effectsOff) {}
    public record RewardIn(@NotBlank @Size(max = 80) String name, @Size(max = 30) String icon, @Min(1) @Max(100000) int price, boolean archived) {}

    @GetMapping("/shop")
    public ShopService.State state(@AuthenticationPrincipal Jwt jwt) { return service.state(CurrentUser.id(jwt)); }

    @PostMapping("/shop/buy/{code}")
    public ShopService.State buy(@AuthenticationPrincipal Jwt jwt, @PathVariable String code) { return service.buy(CurrentUser.id(jwt), code); }

    public record LookIn(String area, String background, boolean backgroundOn, String palette) {}
    @PutMapping("/shop/look")
    public ShopService.State look(@AuthenticationPrincipal Jwt jwt, @RequestBody LookIn in) {
        return service.look(CurrentUser.id(jwt), in.area(), in.background(), in.backgroundOn(), in.palette());
    }

    @PutMapping("/shop/equip")
    public ShopService.State equip(@AuthenticationPrincipal Jwt jwt, @RequestBody EquipIn in) {
        return service.equip(CurrentUser.id(jwt), in.title(), in.frame(), in.effects(), in.effectsOff());
    }

    @GetMapping("/rewards")
    public ShopService.Rewards rewards(@AuthenticationPrincipal Jwt jwt) { return service.rewards(CurrentUser.id(jwt)); }

    @PostMapping("/rewards")
    public ShopService.Rewards create(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody RewardIn in) {
        return service.createReward(CurrentUser.id(jwt), in.name(), in.icon(), in.price());
    }

    @PutMapping("/rewards/{id}")
    public ShopService.Rewards update(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @Valid @RequestBody RewardIn in) {
        return service.updateReward(CurrentUser.id(jwt), id, in.name(), in.icon(), in.price(), in.archived());
    }

    @DeleteMapping("/rewards/{id}")
    public ShopService.Rewards delete(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) { return service.deleteReward(CurrentUser.id(jwt), id); }

    @PostMapping("/rewards/{id}/redeem")
    public ShopService.Rewards redeem(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) { return service.redeem(CurrentUser.id(jwt), id); }
}
