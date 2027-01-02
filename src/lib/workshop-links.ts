export type WorkshopLink = 'songUrl' | 'mapUrl' | 'mapEmbedUrl';

// Rebuild links from allowed targets. Never render host-supplied HTML.
export function workshopLink(kind: WorkshopLink, raw?: string) {
  if (
    !raw ||
    raw.length > 2048 ||
    !/^https:\/\//i.test(raw) ||
    /[\s<>"'\\]/.test(raw)
  )
    return;
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:' || u.username || u.password || u.port) return;
    if (kind === 'songUrl') {
      const id =
        u.hostname === 'youtu.be'
          ? u.pathname.slice(1)
          : [
                'youtube.com',
                'www.youtube.com',
                'music.youtube.com',
                'm.youtube.com',
              ].includes(u.hostname) && u.pathname === '/watch'
            ? u.searchParams.get('v')
            : null;
      if (id && /^[\w-]{11}$/.test(id)) return 'https://youtu.be/' + id;
    } else if (kind === 'mapUrl') {
      if (
        u.hostname === 'maps.app.goo.gl' &&
        /^\/[a-zA-Z0-9]+$/.test(u.pathname)
      )
        return u.origin + u.pathname;
      if (
        ['www.google.com', 'maps.google.com', 'google.com'].includes(
          u.hostname,
        ) &&
        /^\/maps\/(place|search|dir)\//.test(u.pathname)
      )
        return u.href;
    } else if (
      u.origin === 'https://www.google.com' &&
      u.pathname === '/maps/embed' &&
      /^\?pb=![a-z0-9!%+._~-]+$/i.test(u.search) &&
      !u.hash
    )
      return u.href;
  } catch {
    return;
  }
}
