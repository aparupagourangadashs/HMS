export type Operator = "+" | "-" | "*" | "/";

type State = {
  display: string;
  left: string | null;
  operator: Operator | null;
  waiting: boolean;
  replace: boolean;
  repeat: { operator: Operator; right: string } | null;
  expression: string;
  error: string | null;
};

export type CalculatorAction =
  | { type: "digit"; value: string }
  | { type: "decimal" | "clear" | "backspace" | "sign" | "equals" }
  | { type: "operator"; value: Operator };

export const initialCalculatorState: State = {
  display: "0", left: null, operator: null, waiting: false, replace: false,
  repeat: null, expression: "", error: null,
};

const symbols: Record<Operator, string> = { "+": "+", "-": "−", "*": "×", "/": "÷" };
const MAX_DECIMALS = 10;
const ZERO = BigInt(0);
const ONE = BigInt(1);
const TWO = BigInt(2);
const TEN = BigInt(10);

function parse(value: string) {
  const negative = value.startsWith("-");
  const [whole, fraction = ""] = (negative ? value.slice(1) : value).split(".");
  const number = BigInt(`${whole}${fraction}`);
  return { number: negative ? -number : number, scale: fraction.length };
}

function roundQuotient(numerator: bigint, denominator: bigint): bigint {
  const negative = (numerator < ZERO) !== (denominator < ZERO);
  const a = numerator < ZERO ? -numerator : numerator;
  const b = denominator < ZERO ? -denominator : denominator;
  let result = a / b;
  if ((a % b) * TWO >= b) result += ONE;
  return negative ? -result : result;
}

function format(number: bigint, scale: number): string | null {
  if (scale > MAX_DECIMALS) {
    number = roundQuotient(number, TEN ** BigInt(scale - MAX_DECIMALS));
    scale = MAX_DECIMALS;
  }
  const negative = number < ZERO;
  const digits = (negative ? -number : number).toString().padStart(scale + 1, "0");
  const whole = scale ? digits.slice(0, -scale) : digits;
  if (whole.length > 16) return null;
  const fraction = scale ? digits.slice(-scale).replace(/0+$/, "") : "";
  return `${negative ? "-" : ""}${whole}${fraction ? `.${fraction}` : ""}`;
}

function calculate(left: string, operator: Operator, right: string): { value: string } | { error: string } {
  const a = parse(left);
  const b = parse(right);
  let number: bigint;
  let scale: number;
  if (operator === "/" && b.number === ZERO) return { error: "Cannot divide by zero" };
  if (operator === "+" || operator === "-") {
    scale = Math.max(a.scale, b.scale);
    const first = a.number * TEN ** BigInt(scale - a.scale);
    const second = b.number * TEN ** BigInt(scale - b.scale);
    number = operator === "+" ? first + second : first - second;
  } else if (operator === "*") {
    scale = a.scale + b.scale;
    number = a.number * b.number;
  } else {
    scale = MAX_DECIMALS;
    number = roundQuotient(a.number * TEN ** BigInt(b.scale + scale), b.number * TEN ** BigInt(a.scale));
  }
  const value = format(number, scale);
  return value === null ? { error: "Result is too large" } : { value };
}

export function calculatorReducer(state: State, action: CalculatorAction): State {
  if (action.type === "clear") return initialCalculatorState;
  if (state.error) {
    if (action.type === "digit" || action.type === "decimal") return calculatorReducer(initialCalculatorState, action);
    return state;
  }
  if (action.type === "digit") {
    if (!/^\d$/.test(action.value)) return state;
    if (state.waiting || state.replace) {
      return { ...state, display: action.value, waiting: false, replace: false, expression: state.waiting ? state.expression : "", repeat: null };
    }
    if (state.display.replace(/\D/g, "").length >= 16) return state;
    return { ...state, display: state.display === "0" ? action.value : state.display + action.value };
  }
  if (action.type === "decimal") {
    if (state.waiting || state.replace) {
      return { ...state, display: "0.", waiting: false, replace: false, expression: state.waiting ? state.expression : "", repeat: null };
    }
    return state.display.includes(".") ? state : { ...state, display: `${state.display}.` };
  }
  if (action.type === "backspace") {
    if (state.waiting) return state;
    const shortened = state.display.slice(0, -1);
    return { ...state, display: !shortened || shortened === "-" ? "0" : shortened, replace: false, repeat: null, expression: state.replace ? "" : state.expression };
  }
  if (action.type === "sign") {
    if (state.waiting || Number(state.display) === 0) return state;
    return { ...state, display: state.display.startsWith("-") ? state.display.slice(1) : `-${state.display}`, replace: false, repeat: null, expression: state.replace ? "" : state.expression };
  }
  if (action.type === "operator") {
    let value = state.display;
    if (state.operator && state.left !== null && !state.waiting) {
      const result = calculate(state.left, state.operator, state.display);
      if ("error" in result) return { ...initialCalculatorState, error: result.error };
      value = result.value;
    }
    return { ...state, display: value, left: value, operator: action.value, waiting: true, replace: false, repeat: null, expression: `${value} ${symbols[action.value]}` };
  }
  const operation = state.operator ?? (state.replace ? state.repeat?.operator : null);
  const left = state.operator ? state.left : state.display;
  const right = state.operator ? state.display : state.repeat?.right;
  if (!operation || left === null || right === undefined) return state;
  const result = calculate(left, operation, right);
  if ("error" in result) return { ...initialCalculatorState, error: result.error };
  return {
    display: result.value, left: null, operator: null, waiting: false, replace: true,
    repeat: { operator: operation, right }, expression: `${left} ${symbols[operation]} ${right} =`, error: null,
  };
}
