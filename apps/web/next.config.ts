import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
