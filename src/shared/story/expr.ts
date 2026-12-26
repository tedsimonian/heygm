// Adapted from Story Boarder (https://github.com/patricksimonian/story-boarder, commit 5a70620),
// Apache License 2.0; its text is in LICENSE-story-boarder.txt beside this file.
// Changed for HeyGM: the types come from ./types, checks return typed problems, and an
// effect never runs on a value the story does not hold.
import type { StoryState, StoryValue, StoryVariable } from "./types";

/**
 * The expression language behind conditions and effects. It is small on
 * purpose — no loops, no functions, no scripting — so what's written in
 * a scene file stays data: readable, portable, and checkable against the
 * registry before anything runs. The same evaluator serves the simulator
 * and, later, the playable export.
 *
 *   condition := or
 *   or        := and ('or' and)*
 *   and       := not ('and' not)*
 *   not       := 'not' not | compare
 *   compare   := sum (('==' | '!=' | '<=' | '>=' | '<' | '>' | '=' | 'is' | 'is not') sum)?
 *   sum       := product (('+' | '-') product)*
 *   product   := unary (('*' | '/') unary)*
 *   unary     := '-' unary | primary
 *   primary   := number | 'true' | 'false' | name | 'quoted' | '(' condition ')'
 *   effect    := name ('=' | '+=' | '-=') sum
 *
 * A bare name is a variable when the registry declares it, and otherwise
 * an enum value — `city_mood == tense` reads as it should.
 */

export type CompareOp = "==" | "!=" | "<" | "<=" | ">" | ">=";
export type ArithOp = "+" | "-" | "*" | "/";

export type Expr =
  | { kind: "number"; value: number }
  | { kind: "boolean"; value: boolean }
  /** A quoted string, or a bare name the registry doesn't declare — an enum value. */
  | { kind: "name"; value: string; quoted: boolean }
  | { kind: "not"; operand: Expr }
  | { kind: "neg"; operand: Expr }
  | { kind: "and" | "or"; left: Expr; right: Expr }
  | { kind: "compare"; op: CompareOp; left: Expr; right: Expr }
  | { kind: "arith"; op: ArithOp; left: Expr; right: Expr };

export type EffectOp = "=" | "+=" | "-=";

export interface EffectAst {
  target: string;
  op: EffectOp;
  value: Expr;
}

/** Where reading stopped: a 0-based offset into the source. */
export interface ParseError {
  at: number;
}

export type ParseResult<T> = { ok: true; ast: T } | { ok: false; error: ParseError };

// ---------------------------------------------------------------------------
// Tokens
// ---------------------------------------------------------------------------

type Token =
  | { type: "number"; value: number; at: number }
  | { type: "name"; value: string; at: number }
  | { type: "string"; value: string; at: number }
  | { type: "op"; value: string; at: number }
  | { type: "end"; at: number };

const OPERATORS = ["==", "!=", "<=", ">=", "+=", "-=", "<", ">", "=", "+", "-", "*", "/", "(", ")"];

function tokenize(source: string): Token[] | ParseError {
  const tokens: Token[] = [];
  let i = 0;
  while (i < source.length) {
    const ch = source[i] as string;
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9]/.test(ch) || (ch === "." && /[0-9]/.test(source[i + 1] ?? ""))) {
      const match = /^[0-9]*\.?[0-9]+/.exec(source.slice(i)) as RegExpExecArray;
      tokens.push({ type: "number", value: Number(match[0]), at: i });
      i += match[0].length;
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      const match = /^[A-Za-z_][A-Za-z0-9_]*/.exec(source.slice(i)) as RegExpExecArray;
      tokens.push({ type: "name", value: match[0], at: i });
      i += match[0].length;
      continue;
    }
    if (ch === "'" || ch === '"') {
      const close = source.indexOf(ch, i + 1);
      if (close < 0) return { at: i };
      tokens.push({ type: "string", value: source.slice(i + 1, close), at: i });
      i = close + 1;
      continue;
    }
    const op = OPERATORS.find((o) => source.startsWith(o, i));
    if (op) {
      tokens.push({ type: "op", value: op, at: i });
      i += op.length;
      continue;
    }
    return { at: i };
  }
  tokens.push({ type: "end", at: source.length });
  return tokens;
}

// ---------------------------------------------------------------------------
// Parser
// ---------------------------------------------------------------------------

class Parser {
  private pos = 0;
  private tokens: Token[];
  constructor(tokens: Token[]) {
    this.tokens = tokens;
  }

  peek(): Token {
    return this.tokens[Math.min(this.pos, this.tokens.length - 1)] as Token;
  }

  next(): Token {
    const token = this.peek();
    this.pos++;
    return token;
  }

  isOp(...values: string[]): boolean {
    const t = this.peek();
    return t.type === "op" && values.includes(t.value);
  }

  isWord(value: string): boolean {
    const t = this.peek();
    return t.type === "name" && t.value === value;
  }

  fail(at = this.peek().at): never {
    throw new ExprError(at);
  }

  condition(): Expr {
    return this.or();
  }

  private or(): Expr {
    let left = this.and();
    while (this.isWord("or")) {
      this.next();
      left = { kind: "or", left, right: this.and() };
    }
    return left;
  }

  private and(): Expr {
    let left = this.not();
    while (this.isWord("and")) {
      this.next();
      left = { kind: "and", left, right: this.not() };
    }
    return left;
  }

  private not(): Expr {
    if (this.isWord("not")) {
      this.next();
      return { kind: "not", operand: this.not() };
    }
    return this.compare();
  }

  private compare(): Expr {
    const left = this.sum();
    let op: CompareOp | undefined;
    if (this.isOp("==", "=")) op = "==";
    else if (this.isOp("!=", "<", "<=", ">", ">="))
      op = (this.peek() as { value: CompareOp }).value;
    else if (this.isWord("is")) {
      this.next();
      if (this.isWord("not")) {
        this.next();
        return { kind: "compare", op: "!=", left, right: this.sum() };
      }
      return { kind: "compare", op: "==", left, right: this.sum() };
    }
    if (!op) return left;
    this.next();
    return { kind: "compare", op, left, right: this.sum() };
  }

  sum(): Expr {
    let left = this.product();
    while (this.isOp("+", "-")) {
      const op = (this.next() as { value: ArithOp }).value;
      left = { kind: "arith", op, left, right: this.product() };
    }
    return left;
  }

  private product(): Expr {
    let left = this.unary();
    while (this.isOp("*", "/")) {
      const op = (this.next() as { value: ArithOp }).value;
      left = { kind: "arith", op, left, right: this.unary() };
    }
    return left;
  }

  private unary(): Expr {
    if (this.isOp("-")) {
      this.next();
      return { kind: "neg", operand: this.unary() };
    }
    return this.primary();
  }

  private primary(): Expr {
    const t = this.peek();
    if (t.type === "number") {
      this.next();
      return { kind: "number", value: t.value };
    }
    if (t.type === "string") {
      this.next();
      return { kind: "name", value: t.value, quoted: true };
    }
    if (t.type === "name") {
      this.next();
      if (t.value === "true" || t.value === "false")
        return { kind: "boolean", value: t.value === "true" };
      if (t.value === "and" || t.value === "or" || t.value === "not" || t.value === "is") {
        this.fail(t.at);
      }
      return { kind: "name", value: t.value, quoted: false };
    }
    if (t.type === "op" && t.value === "(") {
      this.next();
      const inner = this.condition();
      if (!this.isOp(")")) this.fail();
      this.next();
      return inner;
    }
    return this.fail();
  }

  end(): void {
    const t = this.peek();
    if (t.type !== "end") this.fail();
  }
}

class ExprError extends Error {
  at: number;
  constructor(at: number) {
    super();
    this.at = at;
  }
}

function run<T>(source: string, parse: (parser: Parser) => T): ParseResult<T> {
  const tokens = tokenize(source);
  if (!Array.isArray(tokens)) return { ok: false, error: tokens };
  const parser = new Parser(tokens);
  try {
    const ast = parse(parser);
    parser.end();
    return { ok: true, ast };
  } catch (error) {
    if (error instanceof ExprError) return { ok: false, error: { at: error.at } };
    throw error;
  }
}

export function parseCondition(source: string): ParseResult<Expr> {
  if (source.trim() === "") return { ok: false, error: { at: 0 } };
  return run(source, (p) => p.condition());
}

export function parseEffect(source: string): ParseResult<EffectAst> {
  return run(source, (p) => {
    const target = p.next();
    if (target.type !== "name") throw new ExprError(target.at);
    const op = p.next();
    if (op.type !== "op" || !["=", "+=", "-="].includes(op.value)) {
      throw new ExprError(op.at);
    }
    return { target: target.value, op: op.value as EffectOp, value: p.sum() };
  });
}

// ---------------------------------------------------------------------------
// Evaluation — no eval, no Function: a walk over the tree.
// ---------------------------------------------------------------------------

/** Evaluates against a state; a bare name the state doesn't hold reads as an enum value. */
export function evaluate(expr: Expr, state: StoryState): StoryValue {
  switch (expr.kind) {
    case "number":
    case "boolean":
      return expr.value;
    case "name":
      return !expr.quoted && expr.value in state ? (state[expr.value] as StoryValue) : expr.value;
    case "not":
      return !truthy(evaluate(expr.operand, state));
    case "neg":
      return -Number(evaluate(expr.operand, state));
    case "and":
      return truthy(evaluate(expr.left, state)) && truthy(evaluate(expr.right, state));
    case "or":
      return truthy(evaluate(expr.left, state)) || truthy(evaluate(expr.right, state));
    case "compare":
      return compared(expr.op, evaluate(expr.left, state), evaluate(expr.right, state));
    case "arith": {
      const left = Number(evaluate(expr.left, state));
      const right = Number(evaluate(expr.right, state));
      if (expr.op === "+") return left + right;
      if (expr.op === "-") return left - right;
      return expr.op === "*" ? left * right : left / right;
    }
  }
}

function compared(op: CompareOp, left: StoryValue, right: StoryValue): boolean {
  if (op === "==") return left === right;
  if (op === "!=") return left !== right;
  if (op === "<") return Number(left) < Number(right);
  if (op === "<=") return Number(left) <= Number(right);
  return op === ">" ? Number(left) > Number(right) : Number(left) >= Number(right);
}

const truthy = (value: StoryValue) => value === true;

/** A condition holds when it evaluates to exactly `true`. */
export function holds(expr: Expr, state: StoryState): boolean {
  return evaluate(expr, state) === true;
}

export function applyEffect(effect: EffectAst, state: StoryState): StoryState {
  const value = evaluate(effect.value, state);
  const current = state[effect.target];
  switch (effect.op) {
    case "=":
      return { ...state, [effect.target]: value };
    case "+=":
      return { ...state, [effect.target]: Number(current) + Number(value) };
    case "-=":
      return { ...state, [effect.target]: Number(current) - Number(value) };
  }
}

// ---------------------------------------------------------------------------
// Checking against the story's variables: only those exist.
// ---------------------------------------------------------------------------

/** What is wrong with an expression that reads well: a name nobody declared, or two kinds of value put together. */
export type ExprProblem = { code: "unknown"; name: string } | { code: "mismatch" };

type ValueType = "number" | "boolean" | "enum" | "unknown";
type EnumVariable = Extract<StoryVariable, { type: "enum" }>;
type Typed = { type: ValueType; enumOf?: EnumVariable };

export function checkCondition(expr: Expr, variables: readonly StoryVariable[]): ExprProblem[] {
  const problems: ExprProblem[] = [];
  const { type } = typeOf(expr, variables, problems);
  if (problems.length === 0 && type !== "boolean" && type !== "unknown")
    problems.push({ code: "mismatch" });
  return problems;
}

export function checkEffect(effect: EffectAst, variables: readonly StoryVariable[]): ExprProblem[] {
  const variable = variables.find((v) => v.id === effect.target);
  if (!variable) return [{ code: "unknown", name: effect.target }];
  if (effect.op !== "=" && variable.type !== "number") return [{ code: "mismatch" }];
  const problems: ExprProblem[] = [];
  const value = typeOf(
    effect.value,
    variables,
    problems,
    variable.type === "enum" ? variable : undefined,
  );
  if (problems.length === 0 && value.type !== "unknown" && value.type !== variable.type) {
    problems.push({ code: "mismatch" });
  }
  return problems;
}

/** Every variable an expression reads. */
export function variablesRead(
  expr: Expr,
  variables: readonly StoryVariable[],
  into = new Set<string>(),
): Set<string> {
  switch (expr.kind) {
    case "name":
      if (!expr.quoted && variables.some((v) => v.id === expr.value)) into.add(expr.value);
      break;
    case "not":
    case "neg":
      variablesRead(expr.operand, variables, into);
      break;
    case "and":
    case "or":
    case "compare":
    case "arith":
      variablesRead(expr.left, variables, into);
      variablesRead(expr.right, variables, into);
      break;
  }
  return into;
}

function typeOf(
  expr: Expr,
  variables: readonly StoryVariable[],
  problems: ExprProblem[],
  /** When a bare name is expected to be one of this variable's values. */
  expected?: EnumVariable,
): Typed {
  const expect = (side: Expr, wanted: ValueType) => {
    const { type } = typeOf(side, variables, problems);
    if (type !== wanted && type !== "unknown") problems.push({ code: "mismatch" });
  };
  switch (expr.kind) {
    case "number":
    case "boolean":
      return { type: expr.kind };
    case "name": {
      const variable = expr.quoted ? undefined : variables.find((v) => v.id === expr.value);
      if (variable)
        return variable.type === "enum"
          ? { type: "enum", enumOf: variable }
          : { type: variable.type };
      if (expected) {
        if (!expected.values.includes(expr.value))
          problems.push({ code: "unknown", name: expr.value });
        return { type: "enum", enumOf: expected };
      }
      if (expr.quoted) return { type: "enum" };
      problems.push({ code: "unknown", name: expr.value });
      return { type: "unknown" };
    }
    case "not":
      expect(expr.operand, "boolean");
      return { type: "boolean" };
    case "neg":
      expect(expr.operand, "number");
      return { type: "number" };
    case "and":
    case "or":
      expect(expr.left, "boolean");
      expect(expr.right, "boolean");
      return { type: "boolean" };
    case "arith":
      expect(expr.left, "number");
      expect(expr.right, "number");
      return { type: "number" };
    case "compare": {
      // The side that is a variable is read first, so a bare name on the
      // other side can be one of its values.
      const first = typeOf(expr.left, variables, []);
      const right = typeOf(expr.right, variables, problems, first.enumOf);
      const left = typeOf(expr.left, variables, problems, right.enumOf);
      if (left.type === "unknown" || right.type === "unknown") return { type: "boolean" };
      const ordered = expr.op !== "==" && expr.op !== "!=";
      if (left.type !== right.type || (ordered && left.type !== "number"))
        problems.push({ code: "mismatch" });
      return { type: "boolean" };
    }
  }
}

/** Every variable at the value the story starts with. */
export function initialState(variables: readonly StoryVariable[]): StoryState {
  return Object.fromEntries(variables.map((v) => [v.id, v.initial]));
}
