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
