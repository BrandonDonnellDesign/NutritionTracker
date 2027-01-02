/** @type {import('next').NextConfig} */
const nextConfig = {
  // Browser clients call /api/foods on the same origin, so no cross-origin
  // Access-Control-Allow-Origin headers are required.

  // Development server configuration
  ...(process.env.NODE_ENV === 'development' && {
    // Allow access from any IP in development
    devIndicators: {
      buildActivity: false,
    },
  }),
};

export default nextConfig;
