import LegalPage from "@/components/LegalPage";
export const metadata = { title: "Privacy Policy | Vyoma Route" };
export default function Page() { return (<LegalPage title="Privacy Policy" intro="What we collect, why, and how long we keep it." draft>
  <p>We process tracking IDs you submit, IP addresses (rate limiting and abuse prevention, tracking IDs hashed in logs), essential and authentication cookies, error data sent to Sentry (no secrets or full carrier payloads), and data returned by third-party carrier APIs.</p>
  <p>Lookup logs are retained for a limited period and can be deleted by admins. You may request access or deletion by contacting us. Contact: set your address here.</p>
</LegalPage>); }
