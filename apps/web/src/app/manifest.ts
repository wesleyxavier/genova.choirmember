import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Kit de Ensaio do Coral — IPB",
    short_name: "Kit Coral IPB",
    description: "Partituras em PDF e áudios por naipe para estudar ouvindo e lendo na mesma tela.",
    start_url: "/",
    display: "standalone",
    background_color: "#D48E6A",
    theme_color: "#245940",
    icons: [
      {
        src: "/icon-192.svg",
        sizes: "192x192",
        type: "image/svg+xml",
      },
      {
        src: "/icon-512.svg",
        sizes: "512x512",
        type: "image/svg+xml",
      },
    ],
  };
}
