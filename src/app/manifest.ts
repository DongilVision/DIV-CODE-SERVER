import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "코드서버 · 동일비전",
    short_name: "코드서버",
    description: "사내 로그인 통일과 고객사·프로젝트 코드 마스터",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#171c60",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
