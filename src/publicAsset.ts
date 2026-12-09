/** Builds a URL for a file in public/ using the active Vite deployment base. */
export function publicAsset(path: string) {
  return `${import.meta.env.BASE_URL}${path.replace(/^\/+/, '')}`
}
