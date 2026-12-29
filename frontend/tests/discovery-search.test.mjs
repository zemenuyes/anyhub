// Run with: npm test   (node --test tests/**/*.test.mjs)
// Tests the shared discovery URL builder / parser.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDiscoverySearchURL,
  getDiscoveryLocationFilters,
  getDiscoverySearchFilters,
  hasDiscoveryLocation,
} from '../src/lib/discovery-search.ts';

test('buildDiscoverySearchURL returns /products when nothing is provided', () => {
  assert.equal(buildDiscoverySearchURL({ query: '', location: {} }), '/products');
});

test('buildDiscoverySearchURL carries the search term', () => {
  const url = buildDiscoverySearchURL({ query: 'phone', location: {} });
  assert.equal(url, '/products?search=phone');
});

test('buildDiscoverySearchURL prefers category over free-text query', () => {
  const url = buildDiscoverySearchURL({ query: 'phone', location: {}, categoryId: 12 });
  assert.ok(url.includes('category_hierarchy_id=12'));
  assert.ok(!url.includes('search='));
});

test('buildDiscoverySearchURL keeps the hierarchy id and descriptive fields', () => {
  const url = buildDiscoverySearchURL({
    query: '',
    location: { location_hierarchy_id: 42, region: 'Addis Ababa', subcity: 'Bole' },
  });
  assert.ok(url.includes('location_hierarchy_id=42'));
  assert.ok(url.includes('region=Addis+Ababa'));
  assert.ok(url.includes('subcity=Bole'));
});

test('buildDiscoverySearchURL adds the listing type only when not "all"', () => {
  assert.ok(buildDiscoverySearchURL({ query: '', location: {}, listingType: 'rent' }).includes('type=rent'));
  assert.ok(!buildDiscoverySearchURL({ query: '', location: {}, listingType: 'all' }).includes('type='));
});

const params = (qs) => new URLSearchParams(qs);

test('hasDiscoveryLocation is false without location params', () => {
  assert.equal(hasDiscoveryLocation(params('')), false);
  assert.equal(hasDiscoveryLocation(params('search=phone')), false);
});

test('hasDiscoveryLocation is true with a hierarchy id', () => {
  assert.equal(hasDiscoveryLocation(params('location_hierarchy_id=7')), true);
});

test('getDiscoveryLocationFilters prefers the hierarchy id alone', () => {
  assert.deepEqual(getDiscoveryLocationFilters(params('location_hierarchy_id=7&region=Oromia')), {
    location_hierarchy_id: 7,
  });
});

test('getDiscoveryLocationFilters falls back to text filters', () => {
  assert.deepEqual(getDiscoveryLocationFilters(params('region=Amhara&woreda=01')), {
    region: 'Amhara',
    woreda: '01',
  });
});

test('getDiscoverySearchFilters parses search, category and type', () => {
  assert.deepEqual(
    getDiscoverySearchFilters(params('search=car&category_hierarchy_id=5&type=rent&location_hierarchy_id=3')),
    {
      location_hierarchy_id: 3,
      search: 'car',
      category_id: 5,
      category_hierarchy_id: 5,
      listing_type: 'rent',
    },
  );
});

test('getDiscoverySearchFilters ignores an invalid type', () => {
  const filters = getDiscoverySearchFilters(params('type=nonsense'));
  assert.equal(filters.listing_type, undefined);
});
