import { categoriesOf } from '../utils/shelf';
import './ShelfFilters.css';

const TYPES = [['link', 'Links'], ['video', 'Videos'], ['note', 'Notes'], ['article', 'Articles'], ['file', 'Files']];

export default function ShelfFilters({ resources, value, onChange }) {
  const present = new Set(resources.map(r => r.Resource_Type?.toLowerCase()));
  const types = TYPES.filter(([type]) => present.has(type));
  const categories = categoriesOf(resources);
  const set = (change) => onChange({ ...value, ...change });

  return (
    <div className="shelf-filters">
      {types.length > 1 && (
        <div className="shelf-types" role="group" aria-label="Type">
          {[['', 'All'], ...types].map(([type, label]) => (
            <button key={type} className={`shelf-type ${value.type === type ? 'active' : ''}`} aria-pressed={value.type === type} onClick={() => set({ type })}>
              <span className="hl">{label}</span>
            </button>
          ))}
        </div>
      )}
      <div className="shelf-selects">
        {categories.length > 1 && (
          <select className="shelf-select" aria-label="Category" value={value.category} onChange={e => set({ category: e.target.value })}>
            <option value="">All categories</option>
            {categories.map(c => <option key={c}>{c}</option>)}
          </select>
        )}
        <select className="shelf-select" aria-label="Sort by" value={value.sort} onChange={e => set({ sort: e.target.value })}>
          <option value="newest">Newest</option>
          <option value="upvotes">Most upvoted</option>
        </select>
      </div>
    </div>
  );
}
