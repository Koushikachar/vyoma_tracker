// Shown on every page until the couriers are proven with real parcels. To remove it, set NEXT_PUBLIC_TESTING=false in the hosting settings and redeploy.
export default function TestingBar() {
  return process.env.NEXT_PUBLIC_TESTING === "false" ? null : <p role="note" className="bg-flame px-4 py-2 text-center text-sm font-medium text-ink print:hidden"><b>Testing phase.</b> We are still testing Vyoma Route, so some things may not work yet.</p>;
}
