import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "CRM Legal R360",
    short_name: "R360",
    description: "Gestión jurídica y vehicular",
    lang: "es-MX",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f1f5f9",
    theme_color: "#0f172a",
    icons: [
      { src: "/icons/r360-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/r360-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/r360-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
