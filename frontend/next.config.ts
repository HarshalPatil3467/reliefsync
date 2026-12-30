import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  httpAgentOptions: {
    keepAlive: false,
  },

  allowedDevOrigins: [
    "192.168.56.1",
    "localhost",
    "127.0.0.1",
    "*.trycloudflare.com",
    "*.loca.lt",
    "*.ngrok-free.app",
    "*.ngrok.io",
    "*.pinggy.link",
  ],
};

export default nextConfig;