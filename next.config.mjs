/** @type {import('next').NextConfig} */
const nextConfig = {
  // Don't auto-generate AGENTS.md on `next dev`
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
};

export default nextConfig;
