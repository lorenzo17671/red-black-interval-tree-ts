import test from 'node:test';
import assert from 'node:assert/strict';

import { IntervalTree } from '../src/index.js';

test('empty tree contains nothing', () => {
  const t = new IntervalTree();
  assert.equal(t.isEmpty(), true);
  assert.equal(t.length, 0);
  assert.equal(t.contains(0), false);
  assert.deepEqual(t.find(0), []);
});

test('single interval contains its half-open range only', () => {
  const t = new IntervalTree();
  t.insert(1, 5, 'a');
  assert.equal(t.contains(0.999), false);
  assert.equal(t.contains(1), true);
  assert.equal(t.contains(4.999), true);
  assert.equal(t.contains(5), false);
  assert.deepEqual(t.find(3), ['a']);
});

test('overlapping intervals are all reported in ascending low order', () => {
  const t = new IntervalTree();
  t.insert(10, 20, 'wide');
  t.insert(5, 15, 'left');
  t.insert(12, 30, 'right');
  t.insert(0, 4, 'before');
  assert.deepEqual(t.find(13), ['left', 'wide', 'right']);
  assert.deepEqual(t.find(3), ['before']);
  assert.deepEqual(t.find(25), ['right']);
});

test('findIntervals returns bounds as well as values', () => {
  const t = new IntervalTree();
  t.insert(1, 10, 'x');
  t.insert(8, 12, 'y');
  assert.deepEqual(t.findIntervals(9), [
    { low: 1, high: 10, value: 'x' },
    { low: 8, high: 12, value: 'y' },
  ]);
});

test('duplicate intervals are distinct entries', () => {
  const t = new IntervalTree();
  t.insert(1, 3, 'first');
  t.insert(1, 3, 'second');
  assert.equal(t.length, 2);
  assert.deepEqual(t.find(2), ['first', 'second']);
});

test('adjacent intervals do not overlap', () => {
  const t = new IntervalTree();
  t.insert(0, 5, 'left');
  t.insert(5, 10, 'right');
  assert.deepEqual(t.find(5), ['right']);
  assert.deepEqual(t.find(4.999), ['left']);
});

test('invalid intervals are rejected', () => {
  const t = new IntervalTree();
  assert.throws(() => t.insert(5, 5, 'zero'), RangeError);
  assert.throws(() => t.insert(5, 1, 'inverted'), RangeError);
  assert.throws(() => t.insert(Number.NaN, 1, 'nan'), TypeError);
  assert.throws(() => t.contains(Number.NaN), TypeError);
});

test('entries iterate in ascending low order', () => {
  const t = new IntervalTree();
  t.insert(7, 9, 'g');
  t.insert(1, 3, 'a');
  t.insert(4, 6, 'd');
  const seen = [...t.entries()].map((e) => e.value);
  assert.deepEqual(seen, ['a', 'd', 'g']);
});

test('remove deletes the exact node that was inserted', () => {
  const t = new IntervalTree();
  const a = t.insert(1, 3, 'a');
  t.insert(1, 3, 'b');
  t.remove(a);
  assert.equal(t.length, 1);
  assert.deepEqual(t.find(2), ['b']);
});

test('remove rejects a node from a different tree', () => {
  const t1 = new IntervalTree();
  const t2 = new IntervalTree();
  const n = t1.insert(1, 3, 'a');
  assert.throws(() => t2.remove(n), Error);
});

test('tree stays balanced across many inserts and deletes', () => {
  const t = new IntervalTree();
  const handles = [];
  for (let i = 0; i < 64; i += 1) {
    handles.push(t.insert(i * 2, i * 2 + 3, i));
  }
  // Delete every other interval, exercising the red-black fixup.
  for (let i = 0; i < 64; i += 2) {
    t.remove(handles[i]);
  }
  assert.equal(t.length, 32);
  // Odd intervals remain at 2i .. 2i+3; even ones are gone.
  for (let i = 0; i < 64; i += 1) {
    const p = i * 2 + 1;
    const got = t.find(p).sort((x, y) => x - y);
    if (i % 2 === 1) {
      assert.deepEqual(got, [i]);
    } else {
      assert.deepEqual(got, []);
    }
  }
});

test('contains agrees with find for a random-ish grid of points', () => {
  const t = new IntervalTree();
  const ranges = [
    [0, 10],
    [5, 15],
    [20, 30],
    [22, 24],
    [-5, 0],
    [100, 200],
  ];
  for (const [lo, hi] of ranges) {
    t.insert(lo, hi, `${lo}:${hi}`);
  }
  for (let p = -6; p <= 205; p += 1) {
    const found = t.find(p);
    assert.equal(t.contains(p), found.length > 0, `point ${p}`);
  }
});
