package com.telcoabc.api;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ThreadLocalRandom;

/**
 * Telco ABC demo backend for the WebView mini-apps.
 * In-memory data only. OneAgent instruments it; the RUM JS in the mini-app adds x-dtc
 * to each XHR so Dynatrace links the user action to this request's PurePath.
 */
@SpringBootApplication
@RestController
@RequestMapping("/api")
public class TelcoApi {

    public static void main(String[] args) {
        SpringApplication.run(TelcoApi.class, args);
    }

    @Bean
    WebMvcConfigurer cors(@Value("${telco.cors.origin}") String origin,
                          @Value("${telco.cors.headers}") String[] headers) {
        return new WebMvcConfigurer() {
            @Override
            public void addCorsMappings(CorsRegistry r) {
                r.addMapping("/api/**").allowedOrigins(origin.split(","))
                        .allowedMethods("GET", "POST").allowedHeaders(headers)
                        // Lets page JS read the OneAgent Server-Timing header (diag.html only).
                        .exposedHeaders("Server-Timing");
            }
        };
    }

    record Subscriber(String msisdn, String name, String tier, long balance, double quotaGb) {}
    record Pkg(String id, String name, double gb, int days, long price) {}
    record PurchaseReq(String msisdn, String packageId) {}
    record TopupReq(String msisdn, long amount, String method) {}

    static final List<Pkg> PACKAGES = List.of(
            new Pkg("DAILY-1", "Harian 1GB", 1, 1, 5_000),
            new Pkg("WEEK-7", "Mingguan 7GB", 7, 7, 25_000),
            new Pkg("MONTH-30", "Bulanan 30GB", 30, 30, 85_000),
            new Pkg("MONTH-75", "Bulanan Unlimited 75GB", 75, 30, 150_000),
            new Pkg("GAME-10", "Gaming 10GB", 10, 30, 40_000));

    final Map<String, Subscriber> subs = new ConcurrentHashMap<>();

    // Demo knobs, changed at runtime via POST /api/admin/chaos
    volatile int slowMs = 0;
    volatile int errorPct = 3;

    Subscriber sub(String msisdn) {
        return subs.computeIfAbsent(msisdn, m -> new Subscriber(m,
                "Pelanggan " + m.substring(Math.max(0, m.length() - 4)),
                m.matches(".*[02468]") ? "VIP" : "Regular" /* same rule as miniapps/vip-gate.js */, 50_000, 2.5));
    }

    @GetMapping("/subscriber/{msisdn}")
    Subscriber subscriber(@PathVariable String msisdn) {
        return sub(msisdn);
    }

    // Troubleshooting only (diag.html): echoes what reached the API, so a phone can show whether x-dtc arrived.
    @GetMapping("/debug/echo")
    Map<String, Object> echo(@RequestHeader(value = "x-dtc", required = false) String xDtc,
                             @RequestHeader(value = "Origin", required = false) String origin) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("xDtcReceived", xDtc != null);
        m.put("xDtc", xDtc);
        m.put("origin", origin);
        m.put("at", Instant.now().toString());
        return m;
    }

    @GetMapping("/packages")
    List<Pkg> packages() {
        sleep(40 + ThreadLocalRandom.current().nextInt(80));
        return PACKAGES;
    }

    @PostMapping("/packages/purchase")
    ResponseEntity<?> purchase(@RequestBody PurchaseReq req) {
        Pkg p = PACKAGES.stream().filter(x -> x.id().equals(req.packageId())).findFirst().orElse(null);
        if (p == null) return ResponseEntity.badRequest().body(Map.of("error", "Paket tidak ditemukan"));
        Subscriber s = sub(req.msisdn());
        if (s.balance() < p.price())
            return ResponseEntity.status(HttpStatus.PAYMENT_REQUIRED).body(Map.of("error", "Pulsa tidak cukup"));
        chargeOcs(p.price());
        Subscriber n = new Subscriber(s.msisdn(), s.name(), s.tier(), s.balance() - p.price(), s.quotaGb() + p.gb());
        subs.put(n.msisdn(), n);
        return ResponseEntity.ok(Map.of("trxId", trxId("PKG"), "package", p, "subscriber", n));
    }

    @PostMapping("/topup")
    ResponseEntity<?> topup(@RequestBody TopupReq req) {
        if (req.amount() < 5_000 || req.amount() > 1_000_000)
            return ResponseEntity.badRequest().body(Map.of("error", "Nominal tidak valid"));
        callPaymentGateway(req.method());
        Subscriber s = sub(req.msisdn());
        Subscriber n = new Subscriber(s.msisdn(), s.name(), s.tier(), s.balance() + req.amount(), s.quotaGb());
        subs.put(n.msisdn(), n);
        return ResponseEntity.ok(Map.of("trxId", trxId("TOP"), "subscriber", n));
    }

    @GetMapping("/bill/{msisdn}")
    Map<String, Object> bill(@PathVariable String msisdn) {
        sleep(60 + ThreadLocalRandom.current().nextInt(120));
        Subscriber s = sub(msisdn);
        return Map.of("msisdn", msisdn, "period", "2026-12", "usageGb", 18.4,
                "calls", 132, "sms", 41, "balance", s.balance(), "quotaGb", s.quotaGb());
    }

    @PostMapping("/admin/chaos")
    Map<String, Integer> chaos(@RequestParam(defaultValue = "0") int slowMs,
                               @RequestParam(defaultValue = "3") int errorPct) {
        this.slowMs = slowMs;
        this.errorPct = errorPct;
        return Map.of("slowMs", slowMs, "errorPct", errorPct);
    }

    // Separate methods so they show as named steps in the PurePath (method hotspots).
    void chargeOcs(long amount) {
        sleep(150 + ThreadLocalRandom.current().nextInt(250) + slowMs);
        if (ThreadLocalRandom.current().nextInt(100) < errorPct)
            throw new IllegalStateException("OCS charging timeout (Diameter Gy CCR no answer)");
    }

    void callPaymentGateway(String method) {
        sleep(200 + ThreadLocalRandom.current().nextInt(400) + ("CC".equals(method) ? 300 : 0) + slowMs);
        if (ThreadLocalRandom.current().nextInt(100) < errorPct)
            throw new IllegalStateException("Payment gateway " + method + " returned 504");
    }

    static String trxId(String prefix) {
        return prefix + "-" + Instant.now().toEpochMilli();
    }

    static void sleep(int ms) {
        try { Thread.sleep(ms); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
    }
}
