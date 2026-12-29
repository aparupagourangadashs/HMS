import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { amountInWords } from "./words";

describe("amountInWords", () => {
  it("uses the Indian lakh/crore system", () => {
    assert.equal(amountInWords(1_25_43_210_00), "Rupees One Crore Twenty Five Lakh Forty Three Thousand Two Hundred Ten Only");
  });
  it("includes paise and handles zero", () => {
    assert.equal(amountInWords(1050), "Rupees Ten and Fifty Paise Only");
    assert.equal(amountInWords(0), "Rupees Zero Only");
  });
});
