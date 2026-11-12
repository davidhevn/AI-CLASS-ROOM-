import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'",
          },
        ],
      },
    ];
  },
  serverExternalPackages: [
    "jsdom",
    "@mozilla/readability",
    "@huggingface/transformers",
    "onnxruntime-node",
  ],
  outputFileTracingIncludes: {
    "/api/[[...path]]": [
      "./node_modules/onnxruntime-node/**/*",
      "../../node_modules/onnxruntime-node/**/*",
      "../../node_modules/@huggingface/transformers/**/*",
    ],
  },
};

export default nextConfig;
