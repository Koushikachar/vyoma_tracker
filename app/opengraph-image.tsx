import { ImageResponse } from "next/og";
export const alt = "Vyoma Route: Smarter shipping. Seamless growth."; export const size = { width: 1200, height: 630 }; export const contentType = "image/png";
export default function Image() {
  return new ImageResponse(<div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, background: "#2A1B8D", color: "#ffffff" }}>
    <div style={{ display: "flex", fontSize: 44, fontWeight: 700 }}>Vyoma<span style={{ color: "#FF7A00" }}>Route</span></div>
    <div style={{ display: "flex", fontSize: 76, fontWeight: 700, marginTop: 24 }}>Track Every Shipment.</div>
    <div style={{ display: "flex", fontSize: 32, marginTop: 16, letterSpacing: 4, color: "#FFC107" }}>SMARTER SHIPPING. SEAMLESS GROWTH.</div></div>, size);
}
