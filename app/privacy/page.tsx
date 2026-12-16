import LegalPage from "@/components/LegalPage";
export const metadata = { title: "Privacy Policy | Vyoma Route" };
export default function Page() { return (<LegalPage title="Privacy Policy" intro="What we collect, why, and how long we keep it." draft>
  <p>We process tracking IDs you submit, IP addresses (rate limiting and abuse prevention, tracking IDs hashed in logs), essential and authentication cookies, error data sent to Sentry (no secrets or full carrier payloads), and data returned by third-party carrier APIs.</p>
  <p>If you ship with us, we also keep your business name, address, PAN, GST number, bank account and photos of your papers, to check who you are, pay your COD money and make tax invoices. The PAN, bank account and photos are encrypted and only our admin team can open them. Your customers’ names, phone numbers and addresses are sent to the courier that delivers the parcel.</p>
  <p>Lookup logs are retained for a limited period and can be deleted by admins. You may request access or deletion by contacting us. Contact: set your address here.</p>
</LegalPage>); }
