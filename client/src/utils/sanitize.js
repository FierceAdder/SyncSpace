import DOMPurify from 'dompurify';

// Everything the article editor can produce, and nothing else
const ARTICLE = {
  ALLOWED_TAGS: ['p', 'br', 'div', 'span', 'h1', 'h2', 'h3', 'strong', 'b', 'em', 'i', 'u', 's', 'a', 'img', 'ol', 'ul', 'li', 'blockquote', 'pre', 'code'],
  ALLOWED_ATTR: ['href', 'src', 'alt', 'class', 'style', 'data-list'],
  ALLOW_DATA_ATTR: false,
  ALLOW_ARIA_ATTR: false,
};

const purifier = DOMPurify(window);

purifier.addHook('afterSanitizeAttributes', (node) => {
  // Text colours only: other styles, or the app's own classes, could draw a fake
  // login box over the page
  if (node.hasAttribute('style')) {
    const { color, backgroundColor } = node.style;
    node.removeAttribute('style');
    node.style.color = color;
    node.style.backgroundColor = backgroundColor;
  }
  if (node.hasAttribute('class')) {
    node.className = [...node.classList].filter(c => c.startsWith('ql-')).join(' ');
  }
  if (node.tagName === 'A') {
    node.setAttribute('target', '_blank');
    node.setAttribute('rel', 'noopener noreferrer');
  }
});

export const sanitizeArticle = (html) => purifier.sanitize(html || '', ARTICLE);

// Plain text for previews. Blocks get a space between them; a word that is partly bold does not.
export const articleText = (html) => new DOMParser()
  .parseFromString((html || '').replace(/<(?=\/?(p|div|h[1-6]|li|br|blockquote|pre)\b)/gi, ' <'), 'text/html')
  .body.textContent.replace(/\s+/g, ' ').trim();

// The address if it is a web link, otherwise null (javascript:, data: and so on)
export function safeUrl(url) {
  for (const candidate of [url, `https://${url}`]) { // second try: pasted without https://
    try {
      const { protocol, href } = new URL(candidate);
      return protocol === 'https:' || protocol === 'http:' ? href : null;
    } catch { /* not a full address */ }
  }
  return null;
}

export function openLink(url) {
  const href = safeUrl(url);
  if (href) window.open(href, '_blank', 'noopener');
  return !!href;
}
