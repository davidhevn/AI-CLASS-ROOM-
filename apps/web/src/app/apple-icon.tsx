import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/**
 * AI Class Room Apple Touch Icon — Official Brand Kit symbol with high-res styling.
 */
export default function AppleIcon() {
  return new ImageResponse(
    <div
      style={{
        width: 180,
        height: 180,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 38,
        background: "linear-gradient(145deg, #07172f 0%, #030d1d 100%)",
        border: "2px solid rgba(34, 211, 238, 0.4)",
        boxShadow: "0 8px 32px rgba(0, 184, 247, 0.25)",
      }}
    >
      <svg
        width="130"
        height="130"
        viewBox="0 0 512 512"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="g-apple" x1="0" y1="1" x2="1" y2="0">
            <stop stopColor="#1464F6" />
            <stop offset="0.55" stopColor="#00B8F7" />
            <stop offset="1" stopColor="#16E3E4" />
          </linearGradient>
        </defs>
        <path
          d="M253 44Q260 41 268 44L441 119Q453 125 441 133L358 172Q326 133 260 133Q193 133 160 173L74 134Q60 127 76 119Z"
          fill="url(#g-apple)"
        />
        <path
          d="M161 176Q253 112 357 176L358 194Q315 161 257 161Q205 161 160 196Z"
          fill="#048ACF"
        />
        <path
          d="M226 177Q250 164 276 178Q289 185 297 200L410 397Q422 422 401 438Q379 453 363 430L270 270Q258 247 246 270L151 430Q135 453 111 439Q89 424 104 398L215 199Q221 187 226 177Z"
          fill="url(#g-apple)"
        />
        <path
          d="M238 307Q238 295 250 301L319 342Q331 350 319 358L250 399Q238 405 238 392Z"
          fill="url(#g-apple)"
        />
        <path
          d="M94 137V212"
          stroke="#00BFF3"
          strokeWidth="9"
          strokeLinecap="round"
        />
        <circle cx="94" cy="220" r="12" fill="#00BFF3" />
      </svg>
    </div>,
    { ...size },
  );
}
