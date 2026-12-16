import { redirect } from "next/navigation";
import { getMerchant } from "@/lib/seller/auth";
// Already signed in: go straight to the workspace instead of showing the login form.
export default async function Layout({ children }: { children: React.ReactNode }) { if (await getMerchant()) redirect("/seller"); return children; }
