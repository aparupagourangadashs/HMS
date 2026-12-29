import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { toCsv } from "./csv";

describe("toCsv", () => {
  it("quotes, neutralises formulas and appends totals", () => {
    const csv = toCsv({
      columns: [
        { key: "name", label: "Name" },
        { key: "amount", label: "Amount", kind: "money", total: true },
      ],
      rows: [
        { name: "=HYPERLINK(\"x\")", amount: 12345 },
        { name: "Doe, Jane", amount: -50 },
      ],
    });
    assert.equal(csv, '\uFEFFName,Amount\r\n"\'=HYPERLINK(""x"")",123.45\r\n"Doe, Jane",-0.50\r\nTotal,122.95\r\n');
  });
});
