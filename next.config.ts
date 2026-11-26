import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  serverExternalPackages: ["ffmpeg-static"],
  outputFileTracingIncludes: {
    "/api/catalog/upload": ["node_modules/ffmpeg-static/ffmpeg*"],
  },
}

export default nextConfig
