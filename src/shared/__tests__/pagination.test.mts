import assert from 'node:assert/strict';
import test from 'node:test';

function shouldFetchNextPage(state: {
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  isLoading?: boolean;
}): boolean {
  return Boolean(state.hasNextPage && !state.isFetchingNextPage && !state.isLoading);
}

test('shouldFetchNextPage only triggers when more pages exist and no load is in flight', () => {
  assert.equal(shouldFetchNextPage({ hasNextPage: true, isFetchingNextPage: false, isLoading: false }), true);
  assert.equal(shouldFetchNextPage({ hasNextPage: false, isFetchingNextPage: false, isLoading: false }), false);
  assert.equal(shouldFetchNextPage({ hasNextPage: true, isFetchingNextPage: true, isLoading: false }), false);
  assert.equal(shouldFetchNextPage({ hasNextPage: true, isFetchingNextPage: false, isLoading: true }), false);
});
