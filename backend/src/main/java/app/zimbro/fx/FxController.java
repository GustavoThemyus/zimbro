package app.zimbro.fx;

import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/fx")
public class FxController {
    private final FxService fx;
    public FxController(FxService fx) { this.fx = fx; }

    @GetMapping
    public FxService.Rates rates() { return fx.rates(); }
}
