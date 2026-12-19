---
title: AnTT basics
description: "Learn to read and write AnTT, the proof assistant behind Rattle contracts: syntax, holes, goals, tactics like grind and omega, and the check loop."
---

Every Rattle contract and proof is written in **AnTT**. You can write Rattle code for a while without knowing much about it, but the moment the build prints an open goal you are reading AnTT. This page gives you enough to read contracts, read goals and write short proofs. It is a summary of the upstream primer, written for developers who know Rust and have maybe seen Lean or Agda once.

:::note
This handbook is unofficial. When in doubt, the files listed under [Sources](#sources) are the authority.
:::

## What AnTT is

AnTT is a proof checker for a dependently typed language. Its own overview describes it as a proof assistant for predicative Cartesian cubical type theory, with Agda-like syntax, Rust-style modules, and tactics that are ordinary terms. In practice:

- **Dependent types.** A type can mention values, so `(n : ℕ) → n + 0 ≡ n` is a type, and a function of that type is a proof of the statement.
- **A proof is a term.** There are no tactic scripts and no `by` blocks. When you call `omega` or `grind`, the call is itself a term that stands where a proof is expected.
- **Cubical core.** Equality `x ≡ y` is a *path type*: a function out of an interval with fixed ends. As a result `refl`, `sym`, `ap` and function extensionality are plain library definitions. For Rattle work you rarely need to think about paths directly.
- **A separate kernel.** Unlike Cubical Agda, AnTT has a small kernel that rechecks every term the elaborator and tactics produce.

If you come from Lean or Agda, the shape will feel familiar, but many spellings differ. A few that trip people up:

| Lean / Agda habit | AnTT |
|---|---|
| `sorry`, `{!!}` | `?` or `?name` (a hole) |
| `by omega`, `by simp [a, b]` | `omega`, `simp (a, b)` |
| `fun x => e`, `λ x → e` | `λ x. e` |
| `->`, `∀ x` | `→`, `(x : A) → B` |
| `rfl`, `symm`, `cong` | `refl`, `sym`, `ap` |
| `∧`, `∨`, `True` | `×`, `⊎`, `Unit {0}` |
| `p.1` for the first field | `p.0` (fields are `.0 .1 .2`) |
| `match`, `cases` | clauses, or `elim e [ … ]` |
| `if c then a else b` | `cond c a b` |
| `import`, `open import` | `from M use a, b` |
| `postulate` | `axiom`, refused unless the project allows it |
| `(e : T)` type ascription | `let x : T = e in …` |

## Why Rattle contracts use it

A Rattle `requires` or `ensures` clause holds an AnTT proposition. It never runs. The compiler handles ownership and memory, then leaves you a list of *goals* (facts about values) that you prove in AnTT. The guide's first example:

```rust
#[total]
pub fn max(x: u8, y: u8) -> u8
    ensures { result ≡ specs.larger x y }
{
    if x < y { y } else { x }
}
```

Inside the braces, `specs.larger x y` is AnTT function application, the same idea as `specs::larger(x, y)` in Rust. Clauses see mathematical values: a `u8` is a natural number `ℕ`, a `Vec<T>` is a `List T`, a `bool` is `Bool`, and signed integers are `ℤ` with their own operators such as `<ℤ`. The definition of `larger` lives in the crate's `specs/` folder:

```text
from Prim.Native.Nat use ℕ
from native.Bool use ltb
from std.Bool use cond

abbrev pub larger : ℕ → ℕ → ℕ
larger x y = cond (ltb x y) y x
```

## Reading the syntax

### Application, λ and arrows

- **Application has no parentheses or commas:** `f a b`. Parentheses only group: `f (g a) b`.
- **λ uses a dot:** `λ x y. x + y`. A λ that is the last argument needs no parentheses: `Π_prop λ a. …`.
- **Arrows:** `A → B` is a function type; `(x : A) → B x` is a dependent one; `{x : A} → B` makes `x` implicit.
- **Spaces around operators are mandatory.** `n+n` is a single name. Write `n + n`, `x ≡ y`, `¬ A`. The same goes for list literals: `[ a, b ]`, never `[a, b]`.
- Operator names use `◌` for argument slots, so the plus function is `◌+◌` and you import it as such.

### Logic and numbers

| Symbol | Meaning |
|---|---|
| `a ≡ b` | equality (a path) |
| `A × B` | "and", also a pair type; `(x : A) × P x` is a Σ-type |
| `A ⊎ B` | "or", with constructors `inl` and `inr` |
| `A → B` | "implies" |
| `¬ A` | not A |
| `⊥` | false, the empty type |
| `ℕ` | natural numbers; Rattle uses the native ones from `Prim.Native.Nat` |
| `ℤ` | integers, used for signed Rust types |

`×` is **flat**: `A × B × C` is one triple with fields `.0 .1 .2`, not nested pairs. A tuple must follow the type's nesting exactly. `A ↔ B` is the pair `(A → B) × (B → A)`, so `.0` is the forward direction.

On natural numbers, subtraction stops at 0 and `n / 0` is 0. `suc i` and `i + 1` are not equal by `refl` on native numbers; tactics like `omega` and `grind` bridge them.

### Imports and modules

An AnTT file imports nothing by itself, not even `ℕ` or `≡`. Missing imports are the most common error.

```text
from Prim.Native.Nat use suc, zero, ℕ, ◌+◌, ◌<◌, ◌≤◌
from std.Path use ap, refl, sym, ◌∙◌, ◌≡◌
```

- `from M use a, b as c` brings in items; `use M.N` names a module.
- Names are private by default; `pub` exports them.
- A file is a module only if its parent declares it with a `mod` line (for example `pub mod Foo` in `Lib.antt`).
- `mod _ (params) where` opens a section: every declaration inside is generalized over the parameters. Rattle proof files start with one of these.

### Definitions, `abbrev` and `unfolding`

A declaration is a signature line, then clauses:

```text
twice : ℕ → ℕ
twice n = n + n

twice-zero : twice zero ≡ zero
unfolding twice
twice-zero = refl
```

The key rule: **definitions are shut by default.** Other code, including the rest of the same file and every tactic, treats `twice zero` as stuck until a proof says `unfolding twice` on the line under its signature. `abbrev` marks a definition that unfolds everywhere. For Rattle specs this matters a lot: write `abbrev pub` for spec functions so that clauses can name them and the default tactic can see inside.

### Data types, clauses and `elim`

```text
data Tree {ℓ} (A : Type ℓ) : Type ℓ where
  leaf : Tree A
  node : Tree A → A → Tree A → Tree A

size {ℓ} : {A : Type ℓ} → Tree A → ℕ
size leaf = 0
size (node l x r) = suc (size l + size r)
```

Recursion must be structural (call on a part of the pattern). Patterns are constructors and variables: write `zero` and `suc n`, never `0` or `n + 1`. There are no as-patterns or dot patterns.

`elim` is the one matching expression, the closest thing to Rust's `match`:

```text
pred : ℕ → ℕ
pred = elim [ zero ↦ zero | suc n ↦ n ]

sum : List ℕ → ℕ
sum = elim [ [] ↦ 0 | x ∷ (r → ih) ↦ x + ih ]
```

`(r → ih)` names the induction hypothesis. One subtlety: `elim t [ … ]` on a scrutinee does not refine the goal. If the goal mentions `t`, use clauses, the function form `elim [ … ]`, or a motive `elim t as (λ x. M x) [ … ]`.

### Records

Rattle generates a record type for each function's goals, so records show up constantly.

```text
record Span : Type 0 where
  lo : ℕ
  hi : ℕ
  ordered : lo ≤ hi

widen : Span → Span
widen s = record s { hi = s.hi + 1; ordered = omega s.ordered }
```

Build a value with `record { f = a; g = b }`, read a field with `r.f`, and update with `record r { f = a }`. Each field gets its own line in a declaration.

## Holes and goals

A hole is `?` or `?name`. You put one where you have not finished, and the checker prints what it needs there. A probe `{! e !}` tries a candidate term and says whether it fits, and why not if it does not. `_` is *not* a hole: it asks AnTT to infer a term.

A goal printout lists the context first, one binder per line, then `⊢` and the statement you must prove. From the primer's worked file:

```text
src/Holes.antt:19:49: goal ? in `unit_right₃`
    A : Type ℓ
    ◌⊓◌ : A → A → A
    𝓜 : IsMeet A ◌⊓◌
    u : A
    hu : IsUnit ◌⊓◌ u
    a : A
  ⊢ u ⊓ a ≡ a
```

What to look for:

- **`(computed: …)`** after a line is the same type with calls computed as far as they go. If it reads differently from the goal, that is often your hint.
- **"computes no further"** or **"is stuck on `m`"**: a function is waiting to match on that variable. Split your proof on it.
- **`?7 …`** is a metavariable, an implicit argument not decided yet; the legend says whose.
- **`(not in scope)`** marks a binder your text did not name. Bind it on the left, for example `f {A} x = …`.

In Rattle, the build prints each open goal with the facts it may use (named like `known.requires`, `known.loop-i.invariant`, `known.if-x-y.branch`) and text you can paste. Copy names from the output rather than guessing them.

## The main tactics

Each tactic is a term. Most take a list of extra facts, `omega (lemma x, h)`, and the arithmetic and search tactics also read the hypotheses in scope. `only (…)` keeps those out.

| Goal | Reach for |
|---|---|
| Linear order or equation over native numbers | `omega` |
| Any goal, from hypotheses that contradict on numbers | `absurd omega` |
| Numbers mixed with equations, functions, case splits, `%`, products | `grind` (lemmas listed bare) |
| Code that branches on `Bool`, enums, `Option` | `grind_qf` (facts only, no search; lemmas with their arguments) |
| `a ≡ b` from equations; constructors apart | `cc` |
| Rewrite once / until nothing fits | `rw L t` / `simp L t` |
| Apply lemmas backward | `search L` |
| `IsProp T`, `IsSet T` | `hlevel` |

A few details that matter in practice:

- `rw e t` replaces the left side of `e : a ≡ b` with `b` in the goal, and `t` proves the rest. `rw e ?` shows the rewritten goal; `rw (e₁, ← e₂) t` applies several, the second right to left. `rw L at h` rewrites a hypothesis.
- `simp L` rewrites by **only** the list you give it. There is no global simp set.
- When `omega` or `grind` fails with "the goal does not follow from what it read", it prints values that break the goal. Real values mean a bug or a weak invariant; impossible values mean a fact is missing from what the tactic saw.
- **No tactic does induction.** Prove an inductive fact as a lemma by clauses, passing the recursive call as a fact:

```text
mirror {ℓ} : {A : Type ℓ} → Tree A → Tree A
mirror leaf = leaf
mirror (node l x r) = node (mirror r) x (mirror l)

size-mirror {ℓ} : {A : Type ℓ} (t : Tree A) → size (mirror t) ≡ size t
unfolding size mirror
size-mirror leaf = refl
size-mirror (node l x r) = omega (size-mirror l, size-mirror r)
```

Rattle's default tactic (`auto`, set in `proofs/Lib.antt`) calls `grind_qf`, then `grind` with its rule set. Here is the proof of `max` from the guide, which splits on the `if` and lets `grind_qf` close each branch:

```text
pub max {𝓁} : needs.max-needs {𝓁}
max = record { returns = λ known. elim known.if-x-y.branch [ inl way ↦ grind_qf | inr way ↦ grind_qf ] }
```

## The `antt check` loop

When working on a standalone AnTT project:

```text
antt check --allow-holes FILE   # goals and errors of one file
antt check src                  # finish: exit 0 only with no hole and no error left
antt info FILE:LINE:COL         # goal of a hole, type of a name, where it is defined
antt type FILE NAME             # the type of a definition
antt nf FILE NAME               # evaluate (normal form)
```

The recommended rhythm from the primer:

1. Write the signature and `f x y = ?goal` with binders on the left. Check, and read the context and the line after `⊢`.
2. Fill in from the outside, leaving named holes. Use `{! e !}`, `rw e ?` and `simp L ?` to see what is left.
3. Read the first sentence of each error. It usually says what to write: a `use` line, an `unfolding` line, a missing clause.
4. Finish with `antt check src` and check the exit status: 0 accepted, 1 refused, 2 the command was called wrong, 3 a limit was met.

Inside a Rattle crate there is no `antt-project.json`. `bazel run //PACKAGE:NAME.dev` plays the role of `antt check --allow-holes`, and a full `bazel build` is the finishing check. The step limit cannot be raised from Rattle.

## Common pitfalls

- **Missing spaces.** `a+b` is a name and `[1, 2]` is a parse error. A parse error voids the whole file and hides every other message, so fix it first.
- **Pattern names that are not constructors bind variables.** A typo, an unimported constructor or a constant like `LIMIT` in a pattern matches everything silently. In a Rattle clause, write `result ≡ Some types.LIMIT` rather than matching on `Some LIMIT`.
- **Shut definitions.** A spec that is plain `pub` instead of `abbrev pub` is opaque elsewhere, so goals about it look unprovable. Add `abbrev`, or an `unfolding` line in the proof.
- **λ and tuples need an expected type.** Where nothing decides it you get `ExpectedFunctionType` or `ExpectedRecord`. Give it with a typed `let` or name the implicit, for example `◌≡◌ {A = ℕ} 1 1`.
- **Two kinds of ℕ.** The native `Prim.Native.Nat` (used by Rattle, understood by `omega` and `grind`) and the unary `std.Nat`. Mixing them gives a type mismatch between `ℕ` and `std.Nat.ℕ`.
- **`Bool` is not a proposition.** Write `b ≡ true`, or `result ≡ ltb a 3`.
- **A `&` parameter is a reference value.** In a clause use `xs.now`; for `&mut`, `x.old` and `x.new`.
- **Contracts can be too weak and still prove.** Break the body on purpose and check that the build refuses it.

For the meaning of specific error kinds, see [Common errors and proof goals](/reference/errors/).

## Sources

- [antt/docs/primer.md](https://github.com/anthropics/rattle/blob/main/antt/docs/primer.md)
- [antt/docs/primer-language.md](https://github.com/anthropics/rattle/blob/main/antt/docs/primer-language.md)
- [antt/docs/primer-tactics.md](https://github.com/anthropics/rattle/blob/main/antt/docs/primer-tactics.md)
- [antt/docs/primer-goals.md](https://github.com/anthropics/rattle/blob/main/antt/docs/primer-goals.md)
- [antt/docs/primer-pitfalls.md](https://github.com/anthropics/rattle/blob/main/antt/docs/primer-pitfalls.md)
- [antt/docs/overview.md](https://github.com/anthropics/rattle/blob/main/antt/docs/overview.md)
- [antt/docs/primer/src/Holes.antt](https://github.com/anthropics/rattle/blob/main/antt/docs/primer/src/Holes.antt)
- [skills/antt/SKILL.md](https://github.com/anthropics/rattle/blob/main/skills/antt/SKILL.md)
- [rattle/docs/GUIDE.md](https://github.com/anthropics/rattle/blob/main/rattle/docs/GUIDE.md)
- [rattle/tests/programs/separate/a/proofs/Lib.antt](https://github.com/anthropics/rattle/blob/main/rattle/tests/programs/separate/a/proofs/Lib.antt)
- [rattle/tests/programs/separate/a/specs/Lib.antt](https://github.com/anthropics/rattle/blob/main/rattle/tests/programs/separate/a/specs/Lib.antt)
