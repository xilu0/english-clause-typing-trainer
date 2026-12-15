export function shareLinks(href: string, title: string) {
  const site = new URL(href)
  const url = site.origin + site.pathname
  return {
    url,
    x: 'https://x.com/intent/tweet?' + new URLSearchParams({ text: title, url }),
    facebook: 'https://www.facebook.com/sharer/sharer.php?' + new URLSearchParams({ u: url }),
  }
}
