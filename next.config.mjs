/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "static.atomicvest.com" },
      { protocol: "https", hostname: "**.wallbit.io" },
    ],
  },
};

export default nextConfig;
