import test from "node:test";
import assert from "node:assert/strict";
import { parsePlpFilterQuery, buildPlpFilterQuery } from "./plpFilterQuery.js";

test("parse reads every filter key", () => {
  assert.deepEqual(
    parsePlpFilterQuery("?searchQuery=desk&minPrice=10&maxPrice=150&categoryIds=cat-a,cat-b"),
    { searchQuery: "desk", minPrice: "10", maxPrice: "150", categoryIds: ["cat-a", "cat-b"] },
  );
});

test("parse trims category ids and drops empty ones", () => {
  assert.deepEqual(parsePlpFilterQuery("?categoryIds=cat-a,%20cat-b,,").categoryIds, [
    "cat-a",
    "cat-b",
  ]);
});

test("parse fills missing keys with empty values", () => {
  assert.deepEqual(parsePlpFilterQuery("?searchQuery=monitor"), {
    searchQuery: "monitor",
    minPrice: "",
    maxPrice: "",
    categoryIds: [],
  });
});

test("parse returns null without filter keys", () => {
  assert.equal(parsePlpFilterQuery(""), null);
  assert.equal(parsePlpFilterQuery("?utm_source=social"), null);
});

test("build returns an empty string for empty filters", () => {
  assert.equal(buildPlpFilterQuery({}), "");
  assert.equal(
    buildPlpFilterQuery({ searchQuery: " ", minPrice: "", maxPrice: "", categoryIds: [] }),
    "",
  );
  assert.equal(buildPlpFilterQuery(null), "");
});

test("build keeps only the values that are set", () => {
  assert.equal(
    buildPlpFilterQuery({ searchQuery: "", maxPrice: "150", categoryIds: ["cat-electronics"] }),
    "?maxPrice=150&categoryIds=cat-electronics",
  );
});

test("parse reads back what build writes", () => {
  const filters = {
    searchQuery: "standing desk & lamp",
    minPrice: "5",
    maxPrice: "99",
    categoryIds: ["cat-a", "cat-b"],
  };
  assert.deepEqual(parsePlpFilterQuery(buildPlpFilterQuery(filters)), filters);
});
