// The one way a screen sends something to our server. It never throws: a dropped connection or a broken answer comes back as { success: false } with a message,
// so a button can never stay "busy". offline = we do not know what the server did (no answer, or a host's own error page), which matters when money is involved.
export type Reply = { success: boolean; status: number; offline?: boolean; error?: { message: string }; [k: string]: any };
export async function postJson(url: string, body: object, method = "POST"): Promise<Reply> {
  let r: Response; try { r = await fetch(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); } catch { return { success: false, status: 0, offline: true, error: { message: "Network error. Please try again." } }; }
  const j = await r.json().catch(() => null); return j && typeof j === "object" ? { ...j, success: j.success === true, status: r.status, ...(j.success === true ? {} : { error: { message: j.error?.message ?? "Something went wrong. Please try again." } }) } : { success: false, status: r.status, offline: true, error: { message: "Unexpected answer. Please try again." } };
}
