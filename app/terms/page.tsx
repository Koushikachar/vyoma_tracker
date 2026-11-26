import LegalPage from "@/components/LegalPage";
export const metadata = { title: "Terms of Service | Vyoma Route" };
export default function Page() { return (<LegalPage title="Terms of Service" intro="The rules for using Vyoma Route and its API." draft>
  <p>Tracking information comes from third-party carriers and may be delayed or incomplete; Vyoma Route does not guarantee delivery or accuracy.</p>
  <p>Do not abuse the service or API (scraping, flooding, circumventing rate limits). Liability is limited to the extent permitted by law.</p>
</LegalPage>); }
