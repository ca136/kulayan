import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeTwoWayTarget,
  parseLinkedSku,
} from '../src/sync/inventory-sync.js';

test('parseLinkedSku parses deterministic Kulayan and generic linked SKUs', () => {
  assert.deepEqual(parseLinkedSku('KUL-4610058373-9988776655'), {
    prefix: 'KUL',
    listingId: 4610058373,
    productId: 9988776655,
  });
  assert.deepEqual(parseLinkedSku('ETSY-123-456'), {
    prefix: 'ETSY',
    listingId: 123,
    productId: 456,
  });
  assert.equal(parseLinkedSku('CUSTOM-SKU-NO-NUMBERS'), null);
  assert.equal(parseLinkedSku(''), null);
});

test('two-way sync subtracts a Shopify sale on a 1-of-1 item cleanly', () => {
  const decision = computeTwoWayTarget({
    etsyQty: 1,
    shopifyQty: 0,
    lastSyncedQty: 1,
    direction: 'two-way',
    initPolicy: 'min',
  });
  assert.equal(decision.targetQty, 0);
  assert.equal(decision.updateShopify, false);
  assert.equal(decision.updateEtsy, true);
});

test('two-way sync subtracts an Etsy sale on a 1-of-1 item cleanly', () => {
  const decision = computeTwoWayTarget({
    etsyQty: 0,
    shopifyQty: 1,
    lastSyncedQty: 1,
    direction: 'two-way',
    initPolicy: 'min',
  });
  assert.equal(decision.targetQty, 0);
  assert.equal(decision.updateShopify, true);
  assert.equal(decision.updateEtsy, false);
});

test('two-way sync combines simultaneous sales on both channels without fighting', () => {
  // Baseline 5: 1 sold on Etsy (now 4) and 2 sold on Shopify (now 3) -> target 2
  const decision = computeTwoWayTarget({
    etsyQty: 4,
    shopifyQty: 3,
    lastSyncedQty: 5,
    direction: 'two-way',
    initPolicy: 'min',
  });
  assert.equal(decision.targetQty, 2);
  assert.equal(decision.updateShopify, true);
  assert.equal(decision.updateEtsy, true);
});

test('two-way sync propagates manual restock on Shopify to Etsy', () => {
  const decision = computeTwoWayTarget({
    etsyQty: 1,
    shopifyQty: 4,
    lastSyncedQty: 1,
    direction: 'two-way',
    initPolicy: 'min',
  });
  assert.equal(decision.targetQty, 4);
  assert.equal(decision.updateShopify, false);
  assert.equal(decision.updateEtsy, true);
});

test('initial baseline defaults to min(etsy, shopify) to prevent overselling', () => {
  const decision = computeTwoWayTarget({
    etsyQty: 2,
    shopifyQty: 1,
    lastSyncedQty: undefined,
    direction: 'two-way',
    initPolicy: 'min',
  });
  assert.equal(decision.targetQty, 1);
  assert.equal(decision.updateShopify, false);
  assert.equal(decision.updateEtsy, true);
});
