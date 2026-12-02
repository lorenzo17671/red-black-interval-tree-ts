# red-black-interval-tree-ts

A small, dependency-free Red-Black Interval Tree for answering point-containment queries over numeric ranges.

```js
import { IntervalTree } from './src/index.js';

const tree = new IntervalTree();
tree.insert(1, 5, 'morning');
tree.insert(4, 9, 'late');
tree.insert(12, 20, 'evening');

tree.contains(6);      // true
tree.find(6);          // ['morning', 'late']
tree.find(10);         // []
tree.findIntervals(6); // [{ low: 1, high: 5, value: 'morning' }, { low: 4, high: 9, value: 'late' }]
```

## Why this exists

When you keep a set of numeric ranges and ask “which of these cover point p?”, a linear scan is fine for a handful of ranges and painful for thousands. A balanced binary search tree keyed by the low endpoint answers the query in O(log n + k) time, where k is the number of matching intervals, provided each node also tracks the maximum high endpoint in its subtree. That augmentation is the whole trick: when descending, a subtree whose `max` is not greater than `p` cannot contain any interval that reaches `p`, so it can be skipped entirely.

The implementation is a textbook red-black tree. Insertion and deletion maintain the red-black invariants and the `max` augmentation along the path back to the root. The trade-off is memory: each node carries a parent pointer and a cached `max`, which roughly doubles the per-node footprint compared to a plain unbalanced interval tree. For workloads dominated by containment queries over long-lived interval sets, that is the right trade.

## Intervals are half-open

Every interval is interpreted as `[low, high)`. A point `p` is contained when `low <= p < high`. This is a deliberate choice: closed intervals make adjacent ranges share an endpoint, which forces an arbitrary tie-break and produces surprising double matches. Half-open intervals compose cleanly — `[0, 5)` and `[5, 10)` partition `[0, 10)` with no overlap — and they match the convention used by range-based containers in most standard libraries.

If you need closed intervals, shift your inputs: store `[low, high + 1)` when your values are integers, or choose a small epsilon when they are not.

## API

- `new IntervalTree()` — create an empty tree.
- `insert(low, high, value = null)` — add the half-open interval `[low, high)` with an arbitrary payload. Returns a node handle that can be passed to `remove`. Throws `RangeError` if `low >= high` and `TypeError` if either bound is not a finite number.
- `contains(p)` — `true` if any stored interval contains `p`.
- `find(p)` — array of payloads whose intervals contain `p`, in ascending low order.
- `findIntervals(p)` — same, but each result is `{ low, high, value }`.
- `entries()` — generator over all stored intervals in ascending low order.
- `remove(node)` — delete the exact entry returned by `insert`. Throws if the node belongs to another tree.
- `length` — number of stored entries.
- `isEmpty()` — `true` when the tree holds no entries.

## The awkward edge

Duplicate intervals are allowed, and `find` returns every payload that matches, so the same `(low, high)` pair can appear more than once. Because of that, `remove` is keyed on the node handle returned by `insert`, not on the interval bounds — there is no way to name “the second copy of `[1, 3)`” by value alone. Keep the handle if you plan to remove an entry later.
