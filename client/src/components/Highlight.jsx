// Marks every match of the query, ignoring case
export default function Highlight({ text, query }) {
  const q = query?.trim();
  if (!q || !text) return text;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // A split on one capture group puts the matches at the odd indexes
  return text.split(new RegExp(`(${escaped})`, 'gi')).map((part, i) =>
    i % 2 ? <mark key={i}>{part}</mark> : part
  );
}
