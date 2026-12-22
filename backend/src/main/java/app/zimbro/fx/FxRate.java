package app.zimbro.fx;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "fx_rates")
public class FxRate {
    @Id private String code;
    @Column(nullable = false) private String kind;
    @Column(name = "usd_per_unit", nullable = false, precision = 30, scale = 12) private BigDecimal usdPerUnit;
    @Column(name = "fetched_at", nullable = false) private Instant fetchedAt;

    protected FxRate() {}
    public FxRate(String code, String kind, BigDecimal usdPerUnit, Instant fetchedAt) {
        this.code = code; this.kind = kind; this.usdPerUnit = usdPerUnit; this.fetchedAt = fetchedAt;
    }
    public String getCode() { return code; }
    public String getKind() { return kind; }
    public BigDecimal getUsdPerUnit() { return usdPerUnit; }
    public Instant getFetchedAt() { return fetchedAt; }
    public void update(BigDecimal v, Instant at) { this.usdPerUnit = v; this.fetchedAt = at; }
}
