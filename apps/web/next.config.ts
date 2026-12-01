import { resolve } from "node:path";
import type { NextConfig } from "next";

const config: NextConfig = {
  transpilePackages: ["@r360/ui"],
  ...(process.env.NEXT_STANDALONE === "true" && {
    output: "standalone",
    outputFileTracingRoot: resolve(__dirname, "../.."),
  }),
};

export default config;
