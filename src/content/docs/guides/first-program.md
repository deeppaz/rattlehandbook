---
title: Your first verified Rattle program
description: "Write, prove and run a first Rattle program: start in the Rust dialect, add an ensures contract, define a spec in AnTT, and close the proof goal."
---

**The quickest path to a verified Rattle program is: write ordinary Rust-style code to get memory safety for free, then add one `ensures` contract, define its meaning in `specs/`, and prove the goal the build prints.** This page walks through those steps using examples from the Rattle repository.

*Last checked against the repository: 19 December 2026. You need a built compiler first, see [Install and build](/guides/install/).*

## How is a Rattle crate laid out?

| Path | Contents |
|---|---|
| `src/` | Code and contracts in `.rt` files (`.rs` for code with no contracts) |
| `specs/` | AnTT definitions that contracts use |
| `proofs/` | AnTT proofs |
| `lemmas/` | Proofs other crates can import |
| `BUILD.bazel` | A `rattle_binary` or `rattle_library` rule |

The crate root is `src/main.rt` or `src/lib.rt`.

## Step 1: Can I start without writing proofs?

Yes. Use the Rust dialect with `#![dialect(Rust)]` at the top of the file, or use a `.rs` file. In this dialect overflows and bad indices panic instead of needing proofs. Rattle still proves the code memory safe, with no contracts:

```rust
#![dialect(Rust)]

fn normalize(word: &str) -> String {
    word.chars()
        .filter(|c| c.is_alphabetic())
        .collect::<String>()
        .to_lowercase()
}
```

This proves safety only: the program may still panic, loop forever or print the wrong answer.

## Step 2: How do I add a contract?

In plain Rattle (no dialect line), add an `ensures` clause. The text inside the braces is an AnTT proposition, it never runs.

```rust
// src/lib.rt
#[total]
pub fn max(x: u8, y: u8) -> u8
    ensures { result ≡ specs.larger x y }
{
    if x < y { y } else { x }
}
```

`#[total]` says the function never panics and always terminates. `result` is the return value, `≡` is equality, and `specs.larger x y` calls a definition from your crate's `specs/` folder (AnTT applies functions without parentheses).

## Step 3: How do I define what the contract means?

Contracts cannot call Rattle functions, so you define the vocabulary in AnTT:

```text
-- specs/Lib.antt
from Prim.Native.Nat use ℕ
from native.Bool use ltb
from std.Bool use cond

abbrev pub larger : ℕ → ℕ → ℕ
larger x y = cond (ltb x y) y x
```

`larger` takes two naturals and returns one. `abbrev` lets proofs see through the name to its definition. Inside clauses a `u8` is just a natural number.

## Step 4: How do I prove the goal?

Build the crate. The build prints each open goal and what is known at that point. For `max` there is one goal: the return value meets the `ensures`. A proof is a value of a record type that the compiler generates:

```text
-- proofs/Lib.antt
from RattleGenerated.Prelude use ThisTarget
mod proofs ⦃this_target : ThisTarget⦄ where

use Rattle.a.crate.needs as needs
from std.Logic use inl, inr

pub max {𝓁} : needs.max-needs {𝓁}
max = record { returns = λ known. elim known.if-x-y.branch [ inl way ↦ grind_qf | inr way ↦ grind_qf ] }
```

- `needs.max-needs` has one field per goal; you fill it in like a struct. `a` is the crate's name.
- `known` holds the facts you may use; `known.if-x-y.branch` says which way the `if` went.
- `elim` splits on the branch, and `grind_qf` (a tactic for equalities and arithmetic) closes each case.

### Is there a shortcut for simple goals?

Yes. Set a default tactic in `proofs/Lib.antt`, and it tries every goal you haven't proved yourself:

```text
pub from Rattle.core.specs.Lemmas.Auto use auto as default_tactic
```

Write `?` anywhere in a proof you haven't finished, and the build prints what is needed there.

## Step 5: How do I build and run it?

The example above is a library (`src/lib.rt`) named `a`, which is why the proof says `Rattle.a.crate.needs`:

```python
# BUILD.bazel
load("@rattle//bazel:rules.bzl", "rattle_library")

rattle_library(
    name = "a",
)
```

```bash
bazel build //path/to:a
```

For a program, put `main` in `src/main.rt`, use `rattle_binary` (with `deps = ["@rattle//library/std"]`) and `bazel run //path/to:NAME`. A passing build prints nothing about proofs (except any axioms used). Add `o3 = True` to a binary's rule for an optimized executable. While iterating, `bazel run //path/to:a.dev` rechecks only what changed.

## What next?

- [Contracts](/guides/contracts/): `requires`, references (`.now`, `.old`, `.new`), invariants and loop measures.
- [AnTT basics](/guides/antt-basics/): reading goals and using tactics.
- [Common errors](/reference/errors/): what the build is telling you.
- The repo's `tests/first_programs/` folder has small programs like `bank`, `todo` and `game_of_life` to read.

## Sources

- [rattle/docs/GUIDE.md](https://github.com/anthropics/rattle/blob/main/rattle/docs/GUIDE.md)
- [rattle/tests/programs/separate/a](https://github.com/anthropics/rattle/tree/main/rattle/tests/programs/separate/a)
- [rattle/tests/first_programs](https://github.com/anthropics/rattle/tree/main/rattle/tests/first_programs)
