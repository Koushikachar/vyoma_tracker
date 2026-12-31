// Sends the browser to PayU's payment page with the form our server prepared.
export function goToPayU(p: { action: string; fields: Record<string, string> }) {
  const f = document.createElement("form"); f.method = "POST"; f.action = p.action;
  for (const [name, value] of Object.entries(p.fields)) { const i = document.createElement("input"); i.type = "hidden"; i.name = name; i.value = value; f.append(i); }
  document.body.append(f); f.submit();
}
