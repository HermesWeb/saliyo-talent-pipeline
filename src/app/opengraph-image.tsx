import { ImageResponse } from "next/og";

export const alt = "SALIYO AI — Talent Pipeline";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background:
            "radial-gradient(circle at 82% 18%, rgba(139, 92, 246, 0.42) 0%, transparent 45%), radial-gradient(circle at 18% 88%, rgba(184, 245, 47, 0.22) 0%, transparent 42%), linear-gradient(145deg, #0b0b16 0%, #131129 55%, #0a0a14 100%)",
          color: "#f5f4fc",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <div
              style={{
                width: "52px",
                height: "52px",
                borderRadius: "16px",
                background: "linear-gradient(135deg, #8b5cf6 0%, #b8f52f 100%)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#0b0b16",
                fontSize: "28px",
                fontWeight: 900,
              }}
            >
              S
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div
                style={{
                  display: "flex",
                  fontSize: "28px",
                  fontWeight: 800,
                  letterSpacing: "-0.5px",
                }}
              >
                SALIYO
                <span style={{ color: "#b8f52f", marginLeft: "8px" }}>AI</span>
              </div>
              <div
                style={{
                  fontSize: "13px",
                  fontWeight: 700,
                  letterSpacing: "3px",
                  color: "#a7a4c4",
                }}
              >
                TALENT PIPELINE
              </div>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              padding: "10px 20px",
              borderRadius: "999px",
              background: "rgba(184, 245, 47, 0.14)",
              border: "1px solid rgba(184, 245, 47, 0.45)",
              color: "#b8f52f",
              fontSize: "16px",
              fontWeight: 800,
              letterSpacing: "1.4px",
            }}
          >
            FOUNDING 50 · FREE LAUNCH TOKENS
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "20px",
            maxWidth: "920px",
          }}
        >
          <div
            style={{
              fontSize: "68px",
              fontWeight: 800,
              lineHeight: 1.06,
              letterSpacing: "-2px",
            }}
          >
            Show your talent. Build your future.
          </div>
          <div
            style={{
              fontSize: "26px",
              lineHeight: 1.45,
              color: "#c7c4de",
            }}
          >
            Connect with builders, creatives, and verified opportunities on
            SALIYO AI. Reserve your Founding 50 early-access code today.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            paddingTop: "24px",
            borderTop: "1px solid rgba(255, 255, 255, 0.12)",
            fontSize: "20px",
            color: "#a7a4c4",
          }}
        >
          <div>app.saliyoai.com</div>
          <div style={{ color: "#b8f52f", fontWeight: 700 }}>
            Join the Pipeline →
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    },
  );
}