import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  serverExternalPackages: [],
  typescript: { ignoreBuildErrors: false },
  // Laufzeitdaten gehören nicht ins Tracing (und blockieren den Build, wenn die DB offen ist).
  outputFileTracingExcludes: {
    "*": ["./data/**", "./cache/**", "./.git/**"],
  },
};

export default nextConfig;
