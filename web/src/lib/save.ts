/** Copies text. The older way is for pages without the clipboard, such as an embedded preview. */
export async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* not allowed here */ }
  const box = document.createElement("textarea"), before = document.activeElement as HTMLElement | null;
  box.value = text; box.style.cssText = "position:fixed;top:0;opacity:0";
  document.body.append(box); box.select();
  let ok = false;
  try { ok = document.execCommand("copy"); } catch { /* the reader sees that it failed */ }
  box.remove(); before?.focus({ preventScroll: true });
  return ok;
}

/** Saves a file. Inside a published preview page the host offers its own save call. */
interface Host { use(name: "downloads"): Promise<{ save(f: { filename: string; data: Blob }): Promise<unknown> } | null> }
export async function saveBlob(filename: string, data: Blob): Promise<void> {
  const host = (window as unknown as { claude?: Host }).claude;
  if (host?.use) {
    const downloads = await host.use("downloads");
    if (downloads) { try { await downloads.save({ filename, data }); } catch { /* the viewer declined */ } }
    return;
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(data);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
