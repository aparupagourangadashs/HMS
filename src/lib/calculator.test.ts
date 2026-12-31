import { test } from "node:test";
import assert from "node:assert/strict";
import { calculatorReducer, initialCalculatorState, type CalculatorAction } from "./calculator";

function run(...actions: CalculatorAction[]) {
  return actions.reduce(calculatorReducer, initialCalculatorState);
}

test("calculates decimal amounts without binary floating-point drift", () => {
  const result = run(
    { type: "decimal" }, { type: "digit", value: "1" },
    { type: "operator", value: "+" },
    { type: "decimal" }, { type: "digit", value: "2" }, { type: "equals" },
  );
  assert.equal(result.display, "0.3");
  assert.equal(calculatorReducer(result, { type: "equals" }).display, "0.5");
});

test("chains operations in entry order and replaces a pending operator", () => {
  const result = run(
    { type: "digit", value: "2" }, { type: "operator", value: "+" },
    { type: "operator", value: "*" }, { type: "digit", value: "3" },
    { type: "operator", value: "+" }, { type: "digit", value: "4" }, { type: "equals" },
  );
  assert.equal(result.display, "10");
});

test("rounds division and reports division by zero and oversized results", () => {
  assert.equal(run({ type: "digit", value: "1" }, { type: "operator", value: "/" }, { type: "digit", value: "3" }, { type: "equals" }).display, "0.3333333333");
  const error = run({ type: "digit", value: "1" }, { type: "operator", value: "/" }, { type: "digit", value: "0" }, { type: "equals" });
  assert.equal(error.error, "Cannot divide by zero");
  assert.equal(calculatorReducer(error, { type: "digit", value: "7" }).display, "7");
  const digits: CalculatorAction[] = Array.from({ length: 16 }, () => ({ type: "digit", value: "9" }));
  assert.equal(run(...digits, { type: "operator", value: "+" }, { type: "digit", value: "1" }, { type: "equals" }).error, "Result is too large");
});

test("supports correcting input, signs and starting a new calculation", () => {
  const result = run(
    { type: "digit", value: "1" }, { type: "digit", value: "2" }, { type: "backspace" },
    { type: "sign" }, { type: "operator", value: "*" }, { type: "digit", value: "3" }, { type: "equals" },
  );
  assert.equal(result.display, "-3");
  assert.equal(calculatorReducer(result, { type: "digit", value: "8" }).display, "8");
  assert.equal(calculatorReducer(result, { type: "clear" }).display, "0");
});

test("rounds negative results and limits input digits", () => {
  const third = run({ type: "digit", value: "2" }, { type: "sign" }, { type: "operator", value: "/" }, { type: "digit", value: "3" }, { type: "equals" });
  assert.equal(third.display, "-0.6666666667");
  const digits: CalculatorAction[] = Array.from({ length: 17 }, () => ({ type: "digit", value: "1" }));
  assert.equal(run(...digits).display, "1111111111111111");
});
