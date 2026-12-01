// A fragment survives a direct reload on static GitHub Pages hosting.
export function readInvitation(hash: string): string | null {
  const match = /^#\/room\/([A-Z2-9]{6})$/i.exec(hash)
  return match ? match[1].toUpperCase() : null
}
