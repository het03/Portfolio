/** @type {import('next').NextConfig} */
const nextConfig = {
  // Don't auto-generate AGENTS.md on `next dev`
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
  // Don't advertise the framework in the `X-Powered-By` header
  poweredByHeader: false,
  // The Work page used to live at /works.
  async redirects() {
    return [{ source: "/works", destination: "/work", permanent: true }];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
