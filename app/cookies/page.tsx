import LegalPage from "@/components/LegalPage";
export const metadata = { title: "Cookie Policy | Vyoma Route" };
export default function Page() { return (<LegalPage title="Cookie Policy" intro="The few cookies we use, and what each one is for.">
  <p>Essential cookies keep the site working. A preferences entry stores your theme. Authentication cookies (HTTP-only) hold your admin or seller session.</p>
  <p>Analytics cookies are not used unless enabled and consented to.</p>
</LegalPage>); }
