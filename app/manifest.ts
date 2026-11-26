import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return { name: "Vyoma Route", short_name: "Vyoma Route", description: "Smarter shipping. Seamless growth.", start_url: "/", display: "standalone", background_color: "#F5F7FF", theme_color: "#2A1B8D",
    icons: [{ src: "/icon.png", sizes: "256x256", type: "image/png", purpose: "any" }, { src: "/apple-icon.png", sizes: "180x180", type: "image/png" }] };
}
