/** @type {import('next').NextConfig} */
const nextConfig = {
  async redirects() {
    return [
      { source: "/staffpanel", destination: "/staff", permanent: true },
    ];
  },
};

export default nextConfig;
