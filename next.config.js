/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
  eslint: { ignoreDuringBuilds: true },
  typescript: { ignoreBuildErrors: false },
  images: { unoptimized: true },
  // Actions serveur du CRM : import de fichiers de contacts et pièces jointes (20 Mo max)
  experimental: { serverActions: { bodySizeLimit: '25mb' }, instrumentationHook: true, serverComponentsExternalPackages: ['imapflow', 'pdfkit'] },
};

module.exports = nextConfig;
