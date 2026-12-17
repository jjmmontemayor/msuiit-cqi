import type { NextConfig } from "next";

// The old /admin pages moved into the main app; keep bookmarks working.
const nextConfig: NextConfig = {
  // Syllabus PDFs are uploaded through a server action.
  experimental: { serverActions: { bodySizeLimit: '10mb' } },
  async redirects() {
    return [
      { source: "/admin", destination: "/dashboard", permanent: true },
      { source: "/admin/academic-terms", destination: "/academic-terms", permanent: true },
      { source: "/admin/programs/:id", destination: "/programs/:id/setup/details", permanent: true },
      { source: "/admin/programs/:id/settings/:path*", destination: "/programs/:id/setup/:path*", permanent: true },
      { source: "/admin/programs/:id/attainments/:path*", destination: "/programs/:id/clo-attainments", permanent: true },
      { source: "/admin/programs/:id/mappings/:path*", destination: "/programs/:id/mappings", permanent: true },
      { source: "/admin/programs/:id/courses/:courseId/learning-plan/export", destination: "/programs/:id/courses/:courseId/learning-plan/export", permanent: true },
      { source: "/admin/programs/:id/courses/:courseId/learning-plan", destination: "/programs/:id/courses/:courseId", permanent: true },
      { source: "/admin/programs/:id/:path*", destination: "/programs/:id/:path*", permanent: true },
    ];
  },
};

export default nextConfig;
