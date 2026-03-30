// app/page.tsx
import Link from "next/link";

export default function Home() {
  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#0a0a0f",
        color: "#e2e2e8",
        fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <div style={{ maxWidth: 640, padding: 40, textAlign: "center" }}>
        <div
          style={{
            width: 64,
            height: 64,
            borderRadius: 16,
            background: "linear-gradient(135deg, #6366f1, #ec4899)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            margin: "0 auto 24px",
            fontSize: 28,
          }}
        >
          ⚡
        </div>

        <h1
          style={{
            fontSize: 32,
            fontWeight: 700,
            marginBottom: 12,
            letterSpacing: "-0.03em",
          }}
        >
          Rate Limiter
        </h1>
        <p
          style={{
            color: "#888",
            fontSize: 14,
            lineHeight: 1.7,
            marginBottom: 40,
          }}
        >
          Complete implementation of Sliding Window, Fixed Window, Token Bucket,
          and Tiered rate limiting algorithms with Next.js API middleware and an
          interactive testing dashboard.
        </p>

        <div
          style={{
            display: "flex",
            gap: 12,
            justifyContent: "center",
            flexWrap: "wrap",
          }}
        >
          <Link
            href="/demo"
            style={{
              padding: "14px 32px",
              background: "#6366f1",
              borderRadius: 8,
              color: "#fff",
              fontSize: 14,
              fontWeight: 700,
              textDecoration: "none",
              fontFamily: "inherit",
            }}
          >
            Open Demo Dashboard →
          </Link>
          <Link
            href="/api/rate-limit-status"
            style={{
              padding: "14px 32px",
              background: "transparent",
              border: "1px solid #333",
              borderRadius: 8,
              color: "#aaa",
              fontSize: 14,
              fontWeight: 500,
              textDecoration: "none",
              fontFamily: "inherit",
            }}
          >
            Test API Endpoint
          </Link>
        </div>

        <div
          style={{
            marginTop: 48,
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 16,
            textAlign: "left",
          }}
        >
          {[
            {
              title: "Sliding Window",
              desc: "Precise, no burst problem. Tracks every request timestamp.",
              color: "#6366f1",
              isNew: false,
            },
            {
              title: "Fixed Window",
              desc: "Simple counter-based. Resets at fixed intervals.",
              color: "#f59e0b",
              isNew: false,
            },
            {
              title: "Token Bucket",
              desc: "Controlled bursts. Used by AWS & Stripe in production.",
              color: "#10b981",
              isNew: false,
            },
            {
              title: "Tiered",
              desc: "Free / Pro / Enterprise plans with different limits per user.",
              color: "#ec4899",
              isNew: true,
            },
          ].map((algo) => (
            <div
              key={algo.title}
              style={{
                padding: 16,
                background: "#111118",
                borderRadius: 8,
                border: `1px solid ${algo.isNew ? algo.color + "40" : "#1e1e2e"}`,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  marginBottom: 10,
                }}
              >
                <div
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: "50%",
                    background: algo.color,
                  }}
                />
                {algo.isNew && (
                  <span
                    style={{
                      fontSize: 9,
                      background: algo.color + "30",
                      color: algo.color,
                      padding: "2px 6px",
                      borderRadius: 4,
                      fontWeight: 700,
                      letterSpacing: "0.05em",
                    }}
                  >
                    NEW
                  </span>
                )}
              </div>
              <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                {algo.title}
              </div>
              <div style={{ fontSize: 11, color: "#666", lineHeight: 1.5 }}>
                {algo.desc}
              </div>
            </div>
          ))}
        </div>

        <div style={{ marginTop: 48, fontSize: 11, color: "#444" }}>
          <code>middleware.ts</code> protects all <code>/api/*</code> routes
          with Sliding Window (20 req/min)
        </div>
      </div>
    </div>
  );
}