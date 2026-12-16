// Saves a base64 file (as returned by the CRM document routes) to the user's computer.
export function saveBase64AsFile(base64: string, mimeType: string | null | undefined, fileName: string): boolean {
  try {
    const clean = (base64 || '').replace(/^data:[^;,]*;base64,/i, '');
    const bytes = Uint8Array.from(atob(clean), c => c.charCodeAt(0));
    const blob = new Blob([bytes], { type: mimeType || 'application/octet-stream' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
    return true;
  } catch {
    return false;
  }
}
