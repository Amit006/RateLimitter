// app/demo/page.tsx
"use client";

import { useState, useCallback, useRef, useEffect } from "react";

type Algorithm = "sliding-window" | "fixed-window" | "token-bucket" | "tiered";
type UserTier = "free" | "pro" | "enterprise";

interface LogEntry {
    id: number;
    timestamp: number;
    allowed: boolean;
    remaining: number;
    retryAfterMs: number;
    algorithm: string;
    clientId: string;
    tier?: UserTier;
    tierLimit?: number;
}

const ALGORITHM_INFO: Record<Algorithm, { label: string; description: string; color: string }> = {
    "sliding-window": {
        label: "Sliding Window",
        description: "Tracks each request timestamp. Window slides with current time. Most precise — no burst at edges.",
        color: "#6366f1",
    },
    "fixed-window": {
        label: "Fixed Window",
        description: "Counter resets at fixed intervals. Simple but allows 2× burst at window boundaries.",
        color: "#f59e0b",
    },
    "token-bucket": {
        label: "Token Bucket",
        description: "Bucket fills at steady rate. Allows controlled bursts up to bucket size. Used by AWS & Stripe.",
        color: "#10b981",
    },
    tiered: {
        label: "Tiered",
        description: "Different rate limits per user plan. Free: 5/min, Pro: 30/min, Enterprise: 100/min.",
        color: "#ec4899",
    },
};

const TIER_INFO: Record<UserTier, { label: string; limit: number; color: string; icon: string }> = {
    free: { label: "Free", limit: 5, color: "#94a3b8", icon: "○" },
    pro: { label: "Pro", limit: 30, color: "#6366f1", icon: "◆" },
    enterprise: { label: "Enterprise", limit: 100, color: "#f59e0b", icon: "★" },
};

export default function DemoPage() {
    const [algorithm, setAlgorithm] = useState<Algorithm>("sliding-window");
    const [maxRequests, setMaxRequests] = useState(5);
    const [windowSeconds, setWindowSeconds] = useState(10);
    const [refillRate, setRefillRate] = useState(2);
    const [clientId, setClientId] = useState("user-1");
    const [tier, setTier] = useState<UserTier>("free");
    const [logs, setLogs] = useState<LogEntry[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [burstCount, setBurstCount] = useState(8);
    const [isBursting, setIsBursting] = useState(false);
    const logEndRef = useRef<HTMLDivElement>(null);
    const idCounter = useRef(0);

    useEffect(() => {
        logEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [logs]);

    const sendRequest = useCallback(async () => {
        setIsLoading(true);
        try {
            const res = await fetch("/api/test-rate-limit", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    algorithm,
                    maxRequests,
                    windowSeconds,
                    refillRate,
                    clientId,
                    tier: algorithm === "tiered" ? tier : undefined,
                }),
            });
            const data = await res.json();
            const entry: LogEntry = {
                id: idCounter.current++,
                timestamp: Date.now(),
                allowed: data.allowed,
                remaining: data.meta?.remaining ?? 0,
                retryAfterMs: data.meta?.retryAfterMs ?? 0,
                algorithm: data.algorithm ?? algorithm,
                clientId: data.clientId ?? clientId,
                tier: data.tier,
                tierLimit: data.tierConfig?.maxRequests,
            };
            setLogs((prev) => [...prev, entry]);
        } catch {
            const entry: LogEntry = {
                id: idCounter.current++,
                timestamp: Date.now(),
                allowed: false,
                remaining: 0,
                retryAfterMs: 0,
                algorithm,
                clientId,
                tier: algorithm === "tiered" ? tier : undefined,
            };
            setLogs((prev) => [...prev, entry]);
        }
        setIsLoading(false);
    }, [algorithm, maxRequests, windowSeconds, refillRate, clientId, tier]);

    const sendBurst = useCallback(async () => {
        setIsBursting(true);
        for (let i = 0; i < burstCount; i++) {
            await sendRequest();
            await new Promise((r) => setTimeout(r, 80));
        }
        setIsBursting(false);
    }, [burstCount, sendRequest]);

    const resetLimiter = useCallback(async () => {
        await fetch("/api/test-rate-limit", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "reset" }),
        });
        setLogs([]);
    }, []);

    const allowedCount = logs.filter((l) => l.allowed).length;
    const blockedCount = logs.filter((l) => !l.allowed).length;
    const info = ALGORITHM_INFO[algorithm];
    const isTiered = algorithm === "tiered";

    return (
        <div style={{ minHeight: "100vh", background: "#0a0a0f", color: "#e2e2e8", fontFamily: "'JetBrains Mono', 'Fira Code', monospace" }}>
            {/* Header */}
            <header style={{ borderBottom: "1px solid #1e1e2e", padding: "20px 32px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <div style={{ width: 10, height: 10, borderRadius: "50%", background: info.color, boxShadow: `0 0 12px ${info.color}`, transition: "all 0.3s" }} />
                    <h1 style={{ fontSize: 18, fontWeight: 700, letterSpacing: "-0.02em" }}>
                        Rate Limiter <span style={{ color: "#555", fontWeight: 400 }}>/ interactive demo</span>
                    </h1>
                </div>
                <a href="/" style={{ color: "#666", fontSize: 13, textDecoration: "none" }}>← Back to Home</a>
            </header>

            <div style={{ display: "grid", gridTemplateColumns: "380px 1fr", minHeight: "calc(100vh - 65px)" }}>
                {/* LEFT PANEL — Controls */}
                <aside style={{ borderRight: "1px solid #1e1e2e", padding: "24px", overflowY: "auto" }}>
                    {/* Algorithm Selector */}
                    <label style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: "0.1em", color: "#888", display: "block", marginBottom: 10 }}>
                        Algorithm
                    </label>
                    <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 28 }}>
                        {(Object.keys(ALGORITHM_INFO) as Algorithm[]).map((algo) => (
                            <button
                                key={algo}
                                onClick={() => {
                                    setAlgorithm(algo);
                                    setLogs([]);
                                }}
                                style={{
                                    background: algorithm === algo ? "#1a1a2e" : "transparent",
                                    border: `1px solid ${algorithm === algo ? ALGORITHM_INFO[algo].color : "#1e1e2e"}`,
                                    borderRadius: 8,
                                    padding: "12px 14px",
                                    textAlign: "left",
                                    cursor: "pointer",
                                    color: "#e2e2e8",
                                    transition: "all 0.2s",
                                }}
                            >
                                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                                    <div style={{ width: 8, height: 8, borderRadius: "50%", background: ALGORITHM_INFO[algo].color }} />
                                    <span style={{ fontSize: 13, fontWeight: 600 }}>{ALGORITHM_INFO[algo].label}</span>
                                    {algo === "tiered" && (
                                        <span style={{ fontSize: 10, background: "#ec489930", color: "#ec4899", padding: "2px 6px", borderRadius: 4, fontWeight: 600 }}>NEW</span>
                                    )}
                                </div>
                                <p style={{ fontSize: 11, color: "#777", lineHeight: 1.5, margin: 0 }}>
                                    {ALGORITHM_INFO[algo].description}
                                </p>
                            </button>
                        ))}
                    </div>

                    {/* TIERED: User Plan Selector */}
                    {isTiered && (
                        <>
                            <label style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: "0.1em", color: "#888", display: "block", marginBottom: 10 }}>
                                User Plan
                            </label>
                            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 28 }}>
                                {(Object.keys(TIER_INFO) as UserTier[]).map((t) => {
                                    const ti = TIER_INFO[t];
                                    const isActive = tier === t;
                                    return (
                                        <button
                                            key={t}
                                            onClick={() => setTier(t)}
                                            style={{
                                                display: "flex", alignItems: "center", justifyContent: "space-between",
                                                background: isActive ? "#1a1a2e" : "transparent",
                                                border: `1px solid ${isActive ? ti.color : "#1e1e2e"}`,
                                                borderRadius: 8, padding: "12px 14px",
                                                cursor: "pointer", color: "#e2e2e8", transition: "all 0.2s",
                                            }}
                                        >
                                            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                                <span style={{ fontSize: 16, color: ti.color }}>{ti.icon}</span>
                                                <div>
                                                    <div style={{ fontSize: 13, fontWeight: 600, color: isActive ? ti.color : "#ccc" }}>{ti.label}</div>
                                                    <div style={{ fontSize: 11, color: "#666" }}>{ti.limit} req / min</div>
                                                </div>
                                            </div>
                                            {isActive && (
                                                <div style={{ width: 8, height: 8, borderRadius: "50%", background: ti.color, boxShadow: `0 0 8px ${ti.color}` }} />
                                            )}
                                        </button>
                                    );
                                })}
                            </div>

                            {/* Tier Comparison Bar */}
                            <div style={{ marginBottom: 28, padding: 14, background: "#111118", borderRadius: 8, border: "1px solid #1e1e2e" }}>
                                <div style={{ fontSize: 11, color: "#666", marginBottom: 12, textTransform: "uppercase", letterSpacing: "0.08em" }}>
                                    Plan Comparison (req/min)
                                </div>
                                {(Object.keys(TIER_INFO) as UserTier[]).map((t) => {
                                    const ti = TIER_INFO[t];
                                    const widthPercent = (ti.limit / 100) * 100;
                                    return (
                                        <div key={t} style={{ marginBottom: 8 }}>
                                            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, marginBottom: 4 }}>
                                                <span style={{ color: tier === t ? ti.color : "#666" }}>{ti.label}</span>
                                                <span style={{ color: tier === t ? ti.color : "#555", fontWeight: tier === t ? 700 : 400 }}>{ti.limit}</span>
                                            </div>
                                            <div style={{ height: 6, background: "#1e1e2e", borderRadius: 3, overflow: "hidden" }}>
                                                <div style={{
                                                    width: `${widthPercent}%`, height: "100%",
                                                    background: tier === t ? ti.color : `${ti.color}40`,
                                                    borderRadius: 3, transition: "all 0.3s",
                                                }} />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </>
                    )}

                    {/* Config (non-tiered only) */}
                    {!isTiered && (
                        <>
                            <label style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: "0.1em", color: "#888", display: "block", marginBottom: 10 }}>
                                Configuration
                            </label>
                            <div style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 28 }}>
                                <div>
                                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginBottom: 6 }}>
                                        <span style={{ color: "#aaa" }}>Max Requests</span>
                                        <span style={{ color: info.color, fontWeight: 600 }}>{maxRequests}</span>
                                    </div>
                                    <input type="range" min={1} max={20} value={maxRequests} onChange={(e) => setMaxRequests(+e.target.value)}
                                        style={{ width: "100%", accentColor: info.color }} />
                                </div>
                                {algorithm === "token-bucket" || (
                                    <div>
                                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginBottom: 6 }}>
                                            <span style={{ color: "#aaa" }}>Window (seconds)</span>
                                            <span style={{ color: info.color, fontWeight: 600 }}>{windowSeconds}s</span>
                                        </div>
                                        <input type="range" min={5} max={60} step={5} value={windowSeconds} onChange={(e) => setWindowSeconds(+e.target.value)}
                                            style={{ width: "100%", accentColor: info.color }} />
                                    </div>
                                )}

                                {algorithm === "token-bucket" && (
                                    <div>
                                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginBottom: 6 }}>
                                            <span style={{ color: "#aaa" }}>Refill Rate (tokens/sec)</span>
                                            <span style={{ color: info.color, fontWeight: 600 }}>{refillRate}/s</span>
                                        </div>
                                        <input type="range" min={1} max={10} value={refillRate} onChange={(e) => setRefillRate(+e.target.value)}
                                            style={{ width: "100%", accentColor: info.color }} />
                                    </div>
                                )}
                            </div>
                        </>
                    )}

                    {/* Client ID */}
                    <label style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: "0.1em", color: "#888", display: "block", marginBottom: 10 }}>
                        Client ID
                    </label>
                    <div style={{ display: "flex", gap: 6, marginBottom: 28 }}>
                        {["user-1", "user-2", "user-3"].map((id) => (
                            <button
                                key={id}
                                onClick={() => setClientId(id)}
                                style={{
                                    flex: 1, padding: "8px 0",
                                    background: clientId === id ? "#1a1a2e" : "transparent",
                                    border: `1px solid ${clientId === id ? info.color : "#1e1e2e"}`,
                                    borderRadius: 6, color: clientId === id ? info.color : "#777",
                                    fontSize: 12, cursor: "pointer", fontFamily: "inherit",
                                    fontWeight: clientId === id ? 600 : 400, transition: "all 0.15s",
                                }}
                            >
                                {id}
                            </button>
                        ))}
                    </div>

                    {/* Actions */}
                    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                        <button
                            onClick={sendRequest}
                            disabled={isLoading || isBursting}
                            style={{
                                padding: "14px", background: info.color, border: "none", borderRadius: 8,
                                color: "#fff", fontSize: 14, fontWeight: 700, cursor: isLoading ? "not-allowed" : "pointer",
                                fontFamily: "inherit", opacity: isLoading || isBursting ? 0.5 : 1,
                                transition: "all 0.15s", letterSpacing: "-0.01em",
                            }}
                        >
                            {isLoading ? "Sending..." : isTiered ? `Send as ${TIER_INFO[tier].label} →` : "Send Request →"}
                        </button>

                        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                            <button
                                onClick={sendBurst}
                                disabled={isBursting}
                                style={{
                                    flex: 1, padding: "12px", background: "transparent",
                                    border: `1px solid ${info.color}40`, borderRadius: 8,
                                    color: info.color, fontSize: 13, fontWeight: 600,
                                    cursor: isBursting ? "not-allowed" : "pointer", fontFamily: "inherit",
                                    opacity: isBursting ? 0.5 : 1,
                                }}
                            >
                                {isBursting ? `Sending ${burstCount}...` : `Burst ×${burstCount}`}
                            </button>
                            <input
                                type="number" min={2} max={100} value={burstCount}
                                onChange={(e) => setBurstCount(Math.max(2, Math.min(100, +e.target.value)))}
                                style={{
                                    width: 56, padding: "12px 8px", background: "#111",
                                    border: "1px solid #1e1e2e", borderRadius: 8, color: "#e2e2e8",
                                    fontSize: 13, textAlign: "center", fontFamily: "inherit",
                                }}
                            />
                        </div>

                        <button
                            onClick={resetLimiter}
                            style={{
                                padding: "10px", background: "transparent", border: "1px solid #333",
                                borderRadius: 8, color: "#888", fontSize: 12, cursor: "pointer", fontFamily: "inherit",
                            }}
                        >
                            Reset All Limiters
                        </button>
                    </div>
                </aside>

                {/* RIGHT PANEL — Results */}
                <main style={{ display: "flex", flexDirection: "column", overflow: "hidden" }}>
                    {/* Stats Bar */}
                    <div style={{ display: "flex", gap: 1, borderBottom: "1px solid #1e1e2e", background: "#0f0f17" }}>
                        <div style={{ flex: 1, padding: "16px 24px" }}>
                            <div style={{ fontSize: 11, color: "#666", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 4 }}>Total</div>
                            <div style={{ fontSize: 28, fontWeight: 700, color: "#e2e2e8" }}>{logs.length}</div>
                        </div>
                        <div style={{ width: 1, background: "#1e1e2e" }} />
                        <div style={{ flex: 1, padding: "16px 24px" }}>
                            <div style={{ fontSize: 11, color: "#666", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 4 }}>Allowed</div>
                            <div style={{ fontSize: 28, fontWeight: 700, color: "#22c55e" }}>{allowedCount}</div>
                        </div>
                        <div style={{ width: 1, background: "#1e1e2e" }} />
                        <div style={{ flex: 1, padding: "16px 24px" }}>
                            <div style={{ fontSize: 11, color: "#666", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 4 }}>Blocked</div>
                            <div style={{ fontSize: 28, fontWeight: 700, color: "#ef4444" }}>{blockedCount}</div>
                        </div>
                        <div style={{ width: 1, background: "#1e1e2e" }} />
                        <div style={{ flex: 1, padding: "16px 24px" }}>
                            <div style={{ fontSize: 11, color: "#666", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 4 }}>
                                {isTiered ? "Plan" : "Algorithm"}
                            </div>
                            <div style={{ fontSize: 14, fontWeight: 600, color: isTiered ? TIER_INFO[tier].color : info.color, marginTop: 6 }}>
                                {isTiered ? `${TIER_INFO[tier].icon} ${TIER_INFO[tier].label}` : info.label}
                            </div>
                        </div>
                        {isTiered && (
                            <>
                                <div style={{ width: 1, background: "#1e1e2e" }} />
                                <div style={{ flex: 1, padding: "16px 24px" }}>
                                    <div style={{ fontSize: 11, color: "#666", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 4 }}>Limit</div>
                                    <div style={{ fontSize: 28, fontWeight: 700, color: TIER_INFO[tier].color }}>{TIER_INFO[tier].limit}<span style={{ fontSize: 14, color: "#666" }}>/min</span></div>
                                </div>
                            </>
                        )}
                    </div>

                    {/* Visual Bar Chart */}
                    {logs.length > 0 && (
                        <div style={{ padding: "16px 24px", borderBottom: "1px solid #1e1e2e", background: "#0c0c14" }}>
                            <div style={{ fontSize: 11, color: "#666", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 12 }}>
                                Request Timeline {isTiered && <span style={{ color: TIER_INFO[tier].color }}>({TIER_INFO[tier].label})</span>}
                            </div>
                            <div style={{ display: "flex", gap: 3, alignItems: "flex-end", height: 48, overflow: "hidden" }}>
                                {logs.slice(-80).map((log) => {
                                    const barColor = log.allowed
                                        ? (log.tier ? `${TIER_INFO[log.tier as UserTier]?.color || info.color}cc` : `${info.color}cc`)
                                        : "#ef444480";
                                    return (
                                        <div
                                            key={log.id}
                                            style={{
                                                width: 6, minWidth: 6,
                                                height: log.allowed ? 48 : 20,
                                                borderRadius: "3px 3px 0 0",
                                                background: barColor,
                                                transition: "height 0.3s ease",
                                            }}
                                            title={`${log.allowed ? "✅" : "❌"} ${log.tier ? `[${log.tier}] ` : ""}${new Date(log.timestamp).toLocaleTimeString()} | Remaining: ${log.remaining}`}
                                        />
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {/* Log Table */}
                    <div style={{ flex: 1, overflowY: "auto", padding: 0 }}>
                        {logs.length === 0 ? (
                            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100%", color: "#333", fontSize: 14 }}>
                                <div style={{ textAlign: "center" }}>
                                    <div style={{ fontSize: 48, marginBottom: 16, opacity: 0.3 }}>⚡</div>
                                    <div>Send a request to see results here</div>
                                    <div style={{ fontSize: 12, color: "#444", marginTop: 8 }}>
                                        {isTiered
                                            ? "Switch between Free / Pro / Enterprise and burst to see different limits"
                                            : "Try \"Burst ×8\" to see the limiter in action"}
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                                <thead>
                                    <tr style={{ borderBottom: "1px solid #1e1e2e", position: "sticky", top: 0, background: "#0a0a0f", zIndex: 1 }}>
                                        <th style={thStyle}>#</th>
                                        <th style={thStyle}>Status</th>
                                        <th style={thStyle}>Time</th>
                                        <th style={thStyle}>Client</th>
                                        {isTiered && <th style={thStyle}>Plan</th>}
                                        <th style={{ ...thStyle, textAlign: "right" }}>Remaining</th>
                                        <th style={{ ...thStyle, textAlign: "right" }}>Retry After</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {logs.map((log, i) => (
                                        <tr
                                            key={log.id}
                                            style={{
                                                borderBottom: "1px solid #13131d",
                                                background: !log.allowed ? "#1a0a0a" : i % 2 === 0 ? "transparent" : "#0d0d15",
                                                transition: "background 0.3s",
                                            }}
                                        >
                                            <td style={{ padding: "10px 16px", color: "#555" }}>{i + 1}</td>
                                            <td style={{ padding: "10px 16px" }}>
                                                <span style={{
                                                    display: "inline-flex", alignItems: "center", gap: 6,
                                                    padding: "3px 10px", borderRadius: 99,
                                                    background: log.allowed ? "#22c55e18" : "#ef444418",
                                                    color: log.allowed ? "#22c55e" : "#ef4444",
                                                    fontSize: 12, fontWeight: 600,
                                                }}>
                                                    <span style={{ width: 6, height: 6, borderRadius: "50%", background: "currentColor" }} />
                                                    {log.allowed ? "200 OK" : "429"}
                                                </span>
                                            </td>
                                            <td style={{ padding: "10px 16px", color: "#888" }}>
                                                {new Date(log.timestamp).toLocaleTimeString([], { hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                                                <span style={{ color: "#444" }}>.{String(log.timestamp % 1000).padStart(3, "0")}</span>
                                            </td>
                                            <td style={{ padding: "10px 16px", color: isTiered && log.tier ? TIER_INFO[log.tier as UserTier]?.color : info.color }}>
                                                {log.clientId}
                                            </td>
                                            {isTiered && (
                                                <td style={{ padding: "10px 16px" }}>
                                                    {log.tier && (
                                                        <span style={{
                                                            display: "inline-flex", alignItems: "center", gap: 5,
                                                            padding: "3px 10px", borderRadius: 99, fontSize: 11, fontWeight: 600,
                                                            background: `${TIER_INFO[log.tier as UserTier]?.color || "#666"}18`,
                                                            color: TIER_INFO[log.tier as UserTier]?.color || "#666",
                                                        }}>
                                                            {TIER_INFO[log.tier as UserTier]?.icon} {TIER_INFO[log.tier as UserTier]?.label}
                                                        </span>
                                                    )}
                                                </td>
                                            )}
                                            <td style={{ padding: "10px 16px", textAlign: "right", color: log.remaining === 0 ? "#ef4444" : "#aaa", fontWeight: log.remaining === 0 ? 600 : 400 }}>
                                                {log.remaining}
                                            </td>
                                            <td style={{ padding: "10px 16px", textAlign: "right", color: log.retryAfterMs > 0 ? "#f59e0b" : "#333" }}>
                                                {log.retryAfterMs > 0 ? `${(log.retryAfterMs / 1000).toFixed(1)}s` : "—"}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                        <div ref={logEndRef} />
                    </div>
                </main>
            </div>
        </div>
    );
}

const thStyle: React.CSSProperties = {
    padding: "10px 16px",
    textAlign: "left",
    color: "#555",
    fontSize: 11,
    fontWeight: 500,
    textTransform: "uppercase",
    letterSpacing: "0.08em",
};