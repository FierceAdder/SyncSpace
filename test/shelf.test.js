const { test } = require('node:test');
const assert = require('node:assert/strict');

const shelf = [
    { _id: 'a', Resource_Type: 'link', Category: 'Maths', createdAt: '2026-01-01', Upvotes: ['x', 'y'] },
    { _id: 'b', Resource_Type: 'Note', Category: 'Physics', createdAt: '2026-01-03', Upvotes: [] },
    { _id: 'c', Resource_Type: 'link', Category: ' maths ', createdAt: '2026-01-02' },
];

test('arrangeShelf filters and sorts without touching its input', async () => {
    const { arrangeShelf, categoriesOf } = await import('../client/src/utils/shelf.js');
    const ids = options => arrangeShelf(shelf, options).map(r => r._id).join('');
    const before = structuredClone(shelf);
    assert.equal(ids({ type: '', category: '', sort: 'newest' }), 'bca');
    assert.equal(ids({ type: '', category: '', sort: 'upvotes' }), 'abc');
    assert.equal(ids({ type: 'note', category: '', sort: 'newest' }), 'b');
    assert.equal(ids({ type: 'link', category: 'Maths', sort: 'newest' }), 'ca');
    assert.deepEqual(categoriesOf([...shelf, { Category: '' }, {}]), ['Maths', 'Physics']);
    assert.deepEqual(shelf, before);
});
