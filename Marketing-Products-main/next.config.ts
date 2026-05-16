import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // nodemailer + resend use Node-only APIs (net, dns, tls). Keep them out of
  // any browser bundle Turbopack might try to build.
  serverExternalPackages: ["nodemailer", "resend"],
};

export default nextConfig;
