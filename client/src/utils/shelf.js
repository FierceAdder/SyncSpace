const key = (text) => (text || '').trim().toLowerCase();

export const EVERYTHING = { type: '', category: '', sort: 'newest' };

export function arrangeShelf(resources, { type, category, sort }) {
  const votes = r => r.Upvotes?.length || 0;
  return resources
    .filter(r => (!type || key(r.Resource_Type) === type) && (!category || key(r.Category) === key(category)))
    .sort((a, b) => (sort === 'upvotes' ? votes(b) - votes(a) : 0) || new Date(b.createdAt) - new Date(a.createdAt));
}

// "Maths" and "maths " are one category, shown as first written
export function categoriesOf(resources) {
  const names = new Map();
  for (const { Category } of resources) {
    if (key(Category) && !names.has(key(Category))) names.set(key(Category), Category.trim());
  }
  return [...names.values()].sort((a, b) => a.localeCompare(b));
}
