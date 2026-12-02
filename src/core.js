// Core Red-Black Interval Tree implementation.
//
// The tree stores intervals keyed by their low endpoint, with max-high
// augmentation in every node so that interval overlap queries can prune
// subtrees whose maximum high does not reach the query point.
//
// We use half-open intervals [low, high) throughout. This makes the
// containment predicate for a single point p simply low <= p < high, and
// avoids the double-counting ambiguity that closed intervals create when
// adjacent ranges share an endpoint. The README states this explicitly.

const RED = 0;
const BLACK = 1;

class Node {
  constructor(low, high, value) {
    this.low = low;
    this.high = high;
    this.value = value;
    this.max = high;
    this.left = null;
    this.right = null;
    this.parent = null;
    this.color = RED;
  }
}

function assertNumber(name, x) {
  if (typeof x !== 'number' || Number.isNaN(x)) {
    throw new TypeError(`${name} must be a number`);
  }
}

function assertInterval(low, high) {
  assertNumber('low', low);
  assertNumber('high', high);
  if (!(low < high)) {
    throw new RangeError('interval must satisfy low < high');
  }
}

export class IntervalTree {
  constructor() {
    this.root = null;
    this.size = 0;
  }

  get length() {
    return this.size;
  }

  isEmpty() {
    return this.size === 0;
  }

  // Insert a half-open interval [low, high) associated with an arbitrary value.
  // Duplicate (low, high) pairs are allowed; each insertion is a distinct entry.
  insert(low, high, value = null) {
    assertInterval(low, high);
    const node = new Node(low, high, value);
    this._bstInsert(node);
    this._insertFixup(node);
    this.size += 1;
    return node;
  }

  // Return true if any stored interval contains the point p under the
  // half-open rule low <= p < high.
  contains(p) {
    assertNumber('p', p);
    let node = this.root;
    while (node !== null) {
      if (node.low <= p && p < node.high) {
        return true;
      }
      // Descend toward the side that could still contain p. The max-high
      // augmentation lets us skip whole subtrees whose intervals all end
      // before p.
      if (node.left !== null && node.left.max > p) {
        node = node.left;
      } else {
        node = node.right;
      }
    }
    return false;
  }

  // Return every value whose interval contains p, in ascending low order.
  // Ordering is deterministic because we do an in-order traversal.
  find(p) {
    assertNumber('p', p);
    const out = [];
    this._collect(this.root, p, out);
    return out;
  }

  // Return every stored entry whose interval contains p, in ascending low
  // order. Useful when the caller needs the bounds, not just the payload.
  findIntervals(p) {
    assertNumber('p', p);
    const out = [];
    this._collectIntervals(this.root, p, out);
    return out;
  }

  // Convenience: iterate all stored intervals in ascending low order.
  *entries() {
    yield* this._inorder(this.root);
  }

  // Remove one entry that was returned by insert(). We compare by node
  // identity, so callers who kept the node handle can remove exactly that
  // entry even when duplicate intervals exist.
  remove(node) {
    if (node === null || node === undefined) {
      throw new TypeError('remove requires the node returned by insert');
    }
    if (node.tree !== this) {
      throw new Error('node does not belong to this tree');
    }
    this._deleteNode(node);
    this.size -= 1;
  }

  // --- internal helpers ---------------------------------------------------

  _bstInsert(node) {
    node.tree = this;
    let parent = null;
    let cur = this.root;
    while (cur !== null) {
      parent = cur;
      if (node.low < cur.low) {
        cur = cur.left;
      } else if (node.low > cur.low) {
        cur = cur.right;
      } else if (node.high < cur.high) {
        cur = cur.left;
      } else {
        cur = cur.right;
      }
    }
    node.parent = parent;
    if (parent === null) {
      this.root = node;
    } else if (node.low < parent.low) {
      parent.left = node;
    } else if (node.low > parent.low) {
      parent.right = node;
    } else if (node.high < parent.high) {
      parent.left = node;
    } else {
      parent.right = node;
    }
    this._updateAugmented(node);
    let up = node.parent;
    while (up !== null) {
      this._updateAugmented(up);
      up = up.parent;
    }
  }

  _insertFixup(z) {
    while (z.parent !== null && z.parent.color === RED) {
      const parent = z.parent;
      const grand = parent.parent;
      if (grand === null) {
        break;
      }
      if (parent === grand.left) {
        const uncle = grand.right;
        if (uncle !== null && uncle.color === RED) {
          parent.color = BLACK;
          uncle.color = BLACK;
          grand.color = RED;
          z = grand;
        } else {
          if (z === parent.right) {
            z = parent;
            this._rotateLeft(z);
          }
          z.parent.color = BLACK;
          const g = z.parent.parent;
          if (g !== null) {
            g.color = RED;
            this._rotateRight(g);
          }
        }
      } else {
        const uncle = grand.left;
        if (uncle !== null && uncle.color === RED) {
          parent.color = BLACK;
          uncle.color = BLACK;
          grand.color = RED;
          z = grand;
        } else {
          if (z === parent.left) {
            z = parent;
            this._rotateRight(z);
          }
          z.parent.color = BLACK;
          const g = z.parent.parent;
          if (g !== null) {
            g.color = RED;
            this._rotateLeft(g);
          }
        }
      }
    }
    if (this.root !== null) {
      this.root.color = BLACK;
    }
  }

  _rotateLeft(x) {
    const y = x.right;
    if (y === null) {
      return;
    }
    x.right = y.left;
    if (y.left !== null) {
      y.left.parent = x;
    }
    y.parent = x.parent;
    if (x.parent === null) {
      this.root = y;
    } else if (x === x.parent.left) {
      x.parent.left = y;
    } else {
      x.parent.right = y;
    }
    y.left = x;
    x.parent = y;
    this._updateAugmented(x);
    this._updateAugmented(y);
  }

  _rotateRight(x) {
    const y = x.left;
    if (y === null) {
      return;
    }
    x.left = y.right;
    if (y.right !== null) {
      y.right.parent = x;
    }
    y.parent = x.parent;
    if (x.parent === null) {
      this.root = y;
    } else if (x === x.parent.right) {
      x.parent.right = y;
    } else {
      x.parent.left = y;
    }
    y.right = x;
    x.parent = y;
    this._updateAugmented(x);
    this._updateAugmented(y);
  }

  _updateAugmented(node) {
    if (node === null) {
      return;
    }
    let m = node.high;
    if (node.left !== null && node.left.max > m) {
      m = node.left.max;
    }
    if (node.right !== null && node.right.max > m) {
      m = node.right.max;
    }
    node.max = m;
  }

  _transplant(u, v) {
    if (u.parent === null) {
      this.root = v;
    } else if (u === u.parent.left) {
      u.parent.left = v;
    } else {
      u.parent.right = v;
    }
    if (v !== null) {
      v.parent = u.parent;
    }
  }

  _minimum(node) {
    while (node.left !== null) {
      node = node.left;
    }
    return node;
  }

  _deleteNode(z) {
    let y = z;
    let yOriginalColor = y.color;
    let x;
    let xParent;
    if (z.left === null) {
      x = z.right;
      xParent = z.parent;
      this._transplant(z, z.right);
    } else if (z.right === null) {
      x = z.left;
      xParent = z.parent;
      this._transplant(z, z.left);
    } else {
      y = this._minimum(z.right);
      yOriginalColor = y.color;
      x = y.right;
      if (y.parent === z) {
        xParent = y;
        if (x !== null) {
          x.parent = y;
        }
      } else {
        xParent = y.parent;
        this._transplant(y, y.right);
        y.right = z.right;
        y.right.parent = y;
      }
      this._transplant(z, y);
      y.left = z.left;
      y.left.parent = y;
      y.color = z.color;
    }
    this._recomputeUpward(x !== null ? x : xParent);
    if (yOriginalColor === BLACK) {
      this._deleteFixup(x, xParent);
    }
  }

  _deleteFixup(x, parent) {
    while (x !== this.root && (x === null || x.color === BLACK)) {
      if (parent === null) {
        break;
      }
      if (x === parent.left) {
        let w = parent.right;
        if (w !== null && w.color === RED) {
          w.color = BLACK;
          parent.color = RED;
          this._rotateLeft(parent);
          w = parent.right;
        }
        const wl = w === null ? null : w.left;
        const wr = w === null ? null : w.right;
        if ((wl === null || wl.color === BLACK) && (wr === null || wr.color === BLACK)) {
          if (w !== null) {
            w.color = RED;
          }
          x = parent;
          parent = x.parent;
        } else {
          if (wr === null || wr.color === BLACK) {
            if (wl !== null) {
              wl.color = BLACK;
            }
            if (w !== null) {
              w.color = RED;
              this._rotateRight(w);
            }
            w = parent.right;
          }
          if (w !== null) {
            w.color = parent.color;
            const wr2 = w.right;
            if (wr2 !== null) {
              wr2.color = BLACK;
            }
          }
          parent.color = BLACK;
          this._rotateLeft(parent);
          x = this.root;
          parent = null;
        }
      } else {
        let w = parent.left;
        if (w !== null && w.color === RED) {
          w.color = BLACK;
          parent.color = RED;
          this._rotateRight(parent);
          w = parent.left;
        }
        const wl = w === null ? null : w.left;
        const wr = w === null ? null : w.right;
        if ((wl === null || wl.color === BLACK) && (wr === null || wr.color === BLACK)) {
          if (w !== null) {
            w.color = RED;
          }
          x = parent;
          parent = x.parent;
        } else {
          if (wl === null || wl.color === BLACK) {
            if (wr !== null) {
              wr.color = BLACK;
            }
            if (w !== null) {
              w.color = RED;
              this._rotateLeft(w);
            }
            w = parent.left;
          }
          if (w !== null) {
            w.color = parent.color;
            const wl2 = w.left;
            if (wl2 !== null) {
              wl2.color = BLACK;
            }
          }
          parent.color = BLACK;
          this._rotateRight(parent);
          x = this.root;
          parent = null;
        }
      }
    }
    if (x !== null) {
      x.color = BLACK;
    }
  }

  _recomputeUpward(node) {
    while (node !== null) {
      this._updateAugmented(node);
      node = node.parent;
    }
  }

  _collect(node, p, out) {
    if (node === null) {
      return;
    }
    // In-order traversal visits intervals in ascending low order, which
    // gives deterministic output when several intervals overlap p.
    if (node.left !== null && node.left.max > p) {
      this._collect(node.left, p, out);
    }
    if (node.low <= p && p < node.high) {
      out.push(node.value);
    }
    this._collect(node.right, p, out);
  }

  _collectIntervals(node, p, out) {
    if (node === null) {
      return;
    }
    if (node.left !== null && node.left.max > p) {
      this._collectIntervals(node.left, p, out);
    }
    if (node.low <= p && p < node.high) {
      out.push({ low: node.low, high: node.high, value: node.value });
    }
    this._collectIntervals(node.right, p, out);
  }

  *_inorder(node) {
    if (node === null) {
      return;
    }
    yield* this._inorder(node.left);
    yield { low: node.low, high: node.high, value: node.value };
    yield* this._inorder(node.right);
  }
}
