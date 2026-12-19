---
title: Common errors and proof goals
description: "A practical dictionary of Rattle and AnTT errors and open proof goals: what TypeMismatch, unsolved ?k, step limits, overflow goals and linear values mean, and fixes."
---

This page collects the messages you will see most while building a Rattle crate. Some come from AnTT (the proof checker), some from the Rattle compiler, and some are not errors at all but **open goals** that you are expected to prove. Each entry says what it means, the usual cause, and the usual fix.

Messages are quoted only where the text appears in the upstream repository. Exact wording can change between versions, so search for a few plain words of what you see rather than the full line.

:::note
This handbook is unofficial. The upstream error reference for agents, `skills/rattle/references/errors.md`, has a longer table of Rattle-specific cases.
:::

## How to read an error

An AnTT error starts with `FILE:LINE:COL: Kind:` and its first sentence usually tells you what to write. A short one fits on a line and ends with the declaration it belongs to. Longer ones continue on indented lines: first the suggested fix, then where the two sides differ.

Two rules save a lot of time:

1. **Fix `Parse` and `Layout` errors first.** They void the whole file and hide every other error and goal.
2. **Fix the first broken declaration first.** Everything that uses it is reported as `DependsOnUnadmitted` until it checks.

## AnTT error kinds

### `TypeMismatch`

**Means:** the term has one type and the place expects another ("expected type `X`, but this has type `Y`"). The message may start with where the two types differ, or with what they compute to.

**Typical causes:**

- A definition that does not unfold where you are (see [does not unfold here](#does-not-unfold-here)).
- Native arithmetic that does not compute on variables, such as `n + 1` versus `suc n`, or `n + 0` versus `n`.
- Mixing the native `ℕ` with `std.Nat.ℕ`, or `ℕ` with `ℤ` for signed integers.
- Using `Bool` where a proposition (`Type 0`) is expected.
- A `&` parameter used without `.now` in a Rattle clause.

**Fix:** read the "differ only where" part, which points at the exact subterm. Use `omega` for native arithmetic, take lemmas from `native` instead of `std.Nat`, write `x <ℤ pos 100` for signed values, and write `b ≡ true` or `result ≡ ltb a 3` instead of a bare `Bool`.

### `unsolved ?k`

**Means:** nothing forces an implicit argument or a universe level, so AnTT cannot decide it. AnTT never guesses.

**Fix:** the message has an indented `to decide it, write:` line, such as `f {x = ▢}`. Write what it shows. Don't add implicits in advance; add them when asked.

### `ImplicitNotDetermined`

**Means:** an implicit argument in a signature that no use can ever determine.

**Fix:** make the argument explicit.

### `CannotInfer`

**Means:** a term that can only be *checked*, never inferred, appears where no type is expected. That covers an untyped λ, a tuple or record literal, an `elim`, a tactic call, a numeral or a hole.

**Fix:** give the expected type with a typed `let x : T = e in …`, or move the term into a helper with a signature. When the message says a tactic's goal "is not yet determined", write the blank or implicit around the call: a tactic never chooses it for you.

### `ExpectedFunctionType`, `ExpectedRecord`

**Means:** a λ or tuple meets a type of another form, or a type that is still an unsolved metavariable. Also a projection from something that is not a record.

**Typical cause:** nothing in the surrounding application decides the type, for example `(λ (n : ℕ). n + 0) ≡ (λ (n : ℕ). n)`.

**Fix:** name the head's implicit, as in `◌≡◌ {A = ℕ → ℕ} (λ n. n + 0) (λ n. n)`, or use a typed `let`. A field a record lacks is reported as a `TypeMismatch` instead.

### `Scope`

**Means:** a name is not in scope.

**Fix:** if a module named by your `use` lines has the name, the message gives the line to add. A "did you mean" suggestion is only a guess at the nearest spelling. In Rattle files, remember that an AnTT file imports nothing by itself, not even `ℕ` or `≡`. A `mod` line with no file, or a `use` of a missing library, also gives `Scope` and voids the file.

### `Parse`, `Layout`

**Means:** the text does not parse, or its indentation is wrong. Nothing in the file is admitted, no other error or goal of the file is printed, and only one `Parse` error is shown per run.

**Typical causes:** missing spaces around operators (`a+b` is one name), list literals without spaces (`[1` breaks), ASCII `->` instead of `→`, or Rust syntax inside a clause such as `xs.len()`.

**Fix:** put spaces around every operator, write `[ 1, 2 ]`, and write clauses in AnTT form (`length xs.now`, `max a b`).

### "does not unfold here"

**Means:** your proof needs the body of a definition that is shut at this point. In AnTT every definition is opaque by default, including to the rest of its own file and to every tactic.

**Fix:** add the `unfolding f` line that the message names, directly under the proof's signature. If a *signature* needs to compute with the definition, mark it `abbrev`. Outside its module, `f` can only be opened if it is `abbrev pub` or `unfoldable pub`. For Rattle specs, prefer `abbrev pub` so clauses and the default tactic can see inside.

A related Rattle case: "cannot be unfolded here: take it out of this unfolding", when a name came through a `pub from A use *` re-export. Import it from the file that defines it.

### `ResourceLimit` and "stopped at the step limit"

**Means:** a declaration hit the deterministic step limit (50 million steps by default), or the memory or stack limit. AnTT exits with status 3: this says nothing against your text.

**Fix:**

1. If the refusal mentions a `?N`, write that argument first.
2. Read the two types it was comparing. If they should be equal, prove it as a lemma and rewrite with it instead of letting `refl` compute both sides.
3. Shorten the `unfolding` line and move long `where` helpers to the top level.
4. If a tactic "broke off" or stopped at its own limit, give it less: `only (…)`, lemmas with their arguments, intermediate steps as typed `let`s.

In a Rattle crate the step limit cannot be raised, so splitting the work is the only option.

### `DependsOnUnadmitted`

**Means:** the declaration uses something that was refused or still has holes.

**Fix:** fix the declaration it names, then recheck.

### `MissingCases`, `NotStructural`

`MissingCases` means a function's clauses do not cover every constructor; the message prints the clause to paste. `NotStructural` means a recursive call is not on a part of the pattern. Recurse on a sub-pattern written in the call (not through a `let`), or add a fuel argument.

### `ConstructorOfWrongType` on `refl`

**Means:** no `use` line brought in the path `refl`, so `refl` refers to the prelude's constructor of `Id`.

**Fix:** add `refl` to your `from std.Path use …` line.

### `RewriteNoOccurrence`

**Means:** `rw` found nothing in the goal matching the left side of the equation.

**Fix:** look at the goal with `rw e ?` or a hole, reorder the list, give the lemma its arguments, or unfold the definition that hides the term.

### `AxiomNotAccepted`

**Means:** a file declares or relies on an axiom that the project does not list. The verdict is a refusal with exit status 1.

**Fix:** in AnTT, list the axiom's full name under `"axioms"` in `antt-project.json`. In Rattle, see [axioms](#unlisted-axioms) below.

### `omega` / `grind`: "the goal does not follow from what it read"

**Means:** the arithmetic tactic could not prove the goal from the facts it saw, and it prints values of the unknowns at which the hypotheses hold and the goal fails.

**Fix:** if the values are real, your code or invariant is wrong. If they are impossible, a fact is missing: pass it in the list, `omega (lemma x)`, or strengthen an invariant. Remember `omega` treats `f (i + 1)` and `f (suc i)` as two unrelated unknowns; `grind` joins them. If `grind` says it found no proof and suggests listing a lemma, the fact may need induction, which no tactic does: prove it as a lemma by clauses.

## Rattle: open goals

An open goal is not a compiler bug. The compiler proves the parts about memory and ownership, then prints every fact it needs from you, with what is known at that point (`known.requires`, `known.loop-i.invariant`, `known.push.ensures.value`, and so on) and declarations you can paste.

**Workflow:**

1. Set a default tactic in `proofs/Lib.antt`, for example `pub from Rattle.core.specs.Lemmas.Auto use auto as default_tactic`.
2. Run `bazel run //PACKAGE:NAME.dev` (add `-- --only PREFIX` for some functions). It rechecks only what changed but gives no final verdict.
3. For each remaining goal, ask whether it is true from the printed facts. If not, strengthen a loop invariant or a callee's `ensures`. If so, add a lemma to the rule set or answer that one goal in `proofs/`.
4. Finish with a normal `bazel build`.

Copy goal and fact names from the output. Names come from the code's shape: `while i < n` gives `loop-i`, but `n > i` gives `loop-n`. Label loops to keep names stable. An error like "loop-i is not a field of record …" means the name is wrong; writing `record { zzz = tt }` makes the checker list the real field names.

## Rattle: operator obligations

Rattle does not check arithmetic or indexing at run time in plain (non-Rust-dialect) code. Each operator creates a goal, named after the variable that receives the value:

| Code | Goal name pattern | You prove |
|---|---|---|
| `a + b`, `a - b`, `a * b`, `-a` | `overflow_add-sum` etc. | no overflow |
| `a / b`, `a % b` | `nonzero_div-q` | `b` isn't zero and the quotient doesn't overflow |
| `a << n`, `a >> n` | (a shift goal) | `n` is non-negative and below the bit width |
| `a[i]` | `in_bounds-a` | `i` is in bounds |
| `&a[i..j]` | (a range goal) | the range is in bounds, and on character boundaries for strings |
| `n as u8` | `cast-small` | the value fits |
| float arithmetic | `not_nan_add-x` | the result isn't NaN |

**Fixes:** add a `requires` that bounds the inputs, carry bounds in loop invariants, or switch to methods with defined behavior such as `wrapping_add`. For floats, use `std::num::MaybeNan<f64>` if NaN is acceptable. The default tactic cannot prove even `a * 2.0` safe, because a float argument may already be NaN. Without `#![targets("x86_64-linux")]`, every goal must also hold for a 32-bit `usize`.

A division by a nonzero literal, a literal shift below a fixed width, and a literal index below an array's literal length have no goal.

## Rattle: ownership and linearity

### "a value that can't be dropped is lost here"

The full message adds "pass it on, or give its type `Drop` by a derive or a bound".

**Means:** types in Rattle are **linear by default**. A value must be consumed exactly once, and letting it go out of scope is an error. This also applies to closures, `impl Fn`, `Box<dyn S>` and a `_` binding in some patterns.

**Fix:** `#[derive(Drop)]` on your struct or enum to get Rust's usual behavior, or consume the value with a pattern that names all of its fields. For trait objects and closures, write `Box<dyn S + Drop>` or `impl Fn(u8) -> u8 + Drop`. In a match arm, `Some(_x) => unreachable!()` instead of `Some(_)`.

### Missing `T: Drop` bound

Type parameters are linear too, so generic code that drops a `T` gets the same error. Add a `T: Drop` bound. A type with a linear field cannot implement `Drop` itself.

## Rattle: contracts and marks

### `main` with `println!` can't be `#[total]`

`println!` and other IO need `#[unconfined]`. An unconfined `main` may exit with any status, and the compiler says so: "an unconfined `main` may exit with any status, so it can't promise anything". So it cannot be `#[total]` or have an `ensures`.

**Fix:** mark `main` `#[unconfined] #[partial]` with no clauses and put the contract on a function it calls. For claims about standard input and output, start from `rattle/tests/programs/cat`.

### Tests fail only in `build`

`#[test]` functions are proved too, inherit `#![total]`, and `.dev` skips them. An open goal around `assert_eq!` that appears only in a full build usually means the test needs `#[partial]`.

### Unlisted axioms

By default no proof may use an axiom. To allow excluded middle or choice, list them in the crate's Bazel rule, `axioms = ["Prim.Axiom.lem", "Prim.Axiom.ac"]`. Every crate that depends on it must list them as well. A verified build prints each axiom's name and type, so you can see what the verdict rests on. A crate can't declare its own axioms.

## Rattle: limits and unsupported code

### "no proof can be generated yet …"

**Means:** the compiler cannot generate a proof for this form of code yet. The message names the statement and the reason. One common variant is for a function whose proof exceeds AnTT's step or memory limit, such as a `match` with hundreds of arms that join.

**Fix:** for large functions, split the function or return from each arm (`=> return x`). For other unsupported forms, rewrite the code (for example generics instead of `dyn`) or prove the whole function by hand as `NAME-by_hand` in `proofs/`. The list of known unsupported forms is in `rattle/compiler/proving/proof-terms/README.md`.

### Very large crates

Very large functions and crates can exceed AnTT's step limit, and `rattle` has no option to raise it. Keep functions small.

## Rattle: builds without proofs

`proved = False` in a Bazel rule, or `rattle build --unproved`, skips proofs (and those of dependencies). Rattle makes **no guarantees** for these builds, even for safe code, and a verified crate can't depend on one. Use them to iterate on code, never as a substitute for a passing proof. The same goes for weakening a contract or strengthening a `requires` just to get a pass: a contract can be too weak and still prove, so break the body on purpose and check that the build refuses it.

## Exit statuses

**AnTT** (`antt check`):

| Status | Meaning |
|---|---|
| 0 | accepted |
| 1 | refused: something in the text is wrong or unfinished |
| 2 | `antt` was called incorrectly (a bad flag, an unreadable file, not a module) |
| 3 | AnTT could not tell: a limit was met, or AnTT has a bug |

Piping through `tail` hides the status unless the shell has `set -o pipefail`.

**Rattle builds:** go by Bazel's exit status. The executable `NAME.verdict` and its copy in `bazel-bin` are from the last *successful* build and can remain after a failed one, so their existence proves nothing.

**Rattle programs at run time:** `main` may return its exit status as a `u8`. A panic does not unwind: it kills the process with `SIGILL` without running destructors. A stack overflow silently kills it with `SIGTRAP`.

## Sources

- [antt/docs/primer.md](https://github.com/anthropics/rattle/blob/main/antt/docs/primer.md)
- [antt/docs/primer-goals.md](https://github.com/anthropics/rattle/blob/main/antt/docs/primer-goals.md)
- [antt/docs/primer-pitfalls.md](https://github.com/anthropics/rattle/blob/main/antt/docs/primer-pitfalls.md)
- [antt/docs/tooling.md](https://github.com/anthropics/rattle/blob/main/antt/docs/tooling.md)
- [skills/antt/SKILL.md](https://github.com/anthropics/rattle/blob/main/skills/antt/SKILL.md)
- [skills/rattle/SKILL.md](https://github.com/anthropics/rattle/blob/main/skills/rattle/SKILL.md)
- [skills/rattle/references/errors.md](https://github.com/anthropics/rattle/blob/main/skills/rattle/references/errors.md)
- [rattle/docs/GUIDE.md](https://github.com/anthropics/rattle/blob/main/rattle/docs/GUIDE.md)
- [rattle/docs/REFERENCE.md](https://github.com/anthropics/rattle/blob/main/rattle/docs/REFERENCE.md)
- [rattle/compiler/proving/derivation/README.md](https://github.com/anthropics/rattle/blob/main/rattle/compiler/proving/derivation/README.md)
- [rattle/compiler/proving/proof-terms/README.md](https://github.com/anthropics/rattle/blob/main/rattle/compiler/proving/proof-terms/README.md)
- [rattle/compiler/proving/statements/src/error.rt](https://github.com/anthropics/rattle/blob/main/rattle/compiler/proving/statements/src/error.rt)
- [rattle/tests/errors/patterns.stderr](https://github.com/anthropics/rattle/blob/main/rattle/tests/errors/patterns.stderr)
