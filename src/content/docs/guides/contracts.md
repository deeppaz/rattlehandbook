---
title: Contracts
description: How Rattle contracts work, from requires and ensures to total, never_panics, ghost invariants, models, loop measures and closure contracts, with examples.
---

A contract says what a function assumes and what it guarantees. In Rattle, contracts are not runtime checks: the compiler turns them into proof goals, and the build fails unless every goal is proved. This page walks through the pieces you will meet in practice. The syntax is still changing upstream, so treat the examples as a snapshot of the current research preview.

## The shape of a contract

Clauses go after the signature (and after any `where`), before the body, in any order.

```rust
#[total]
pub fn max(x: u8, y: u8) -> u8
    ensures { result ≡ specs.larger x y }
{
    if x < y { y } else { x }
}
```

The text inside a clause's braces is an AnTT proposition. It never runs. AnTT applies functions without parentheses, so `specs.larger x y` reads like `specs::larger(x, y)` in Rust.

| Clause | Meaning |
|---|---|
| `requires { P }` | Every verified caller must prove `P`. Nothing checks it at run time. |
| `ensures { Q }` | `Q` holds if the function returns. |
| `ensures sum { .. }` | A named clause. Its goal is `returns-clause-sum`, and callers see it as `.ensures.sum`. An unnamed one is `.ensures.value`. |
| `ghost limit: { ℕ }` | A parameter that only clauses see. Callers supply it in `proofs/Invariants.antt`. |

A clause that spans several lines has to start on the line below its `{`.

### What a clause can see

The compiler puts these names in scope for every clause:

- **Arguments**, under their own names.
- **`result`**, the return value, in an `ensures`.
- **`specs`**, the crate's own AnTT definitions from `specs/Lib.antt`. Clauses cannot call Rattle functions, so this is where you define the vocabulary for your contracts.
- **`types`**, the AnTT definitions the compiler generates for your types and constants, such as `types.LIMIT` or an enum variant.
- **The prelude**, `RattleGenerated.Prelude`: numbers, lists, logic, `length`, `max`, `⊤` and friends.

Anything else needs an import, written as a `ghost` block in the `.rt` file:

```rust
ghost { from native.List use get_elem? as item_at };
```

A clause cannot skip the import by writing a full path like `std.List.map`, and a `ghost` block cannot import a module named like a library (`std`, `native`, `text`) unless you rename it with `as`.

Clauses see mathematical values, not machine values. A `u8` is a natural number `ℕ`, a `Vec<T>` or array is a `List T`, a `Box<T>` is just `T`, and a signed integer is a `ℤ` with its own operators (`x <ℤ pos 100`, `x +ℤ pos 1`). A `bool` is a `Bool` value, not a proposition, so write `b ≡ true`. AnTT reserves some words (`data`, `record`, `open`, `elim` and others), so a parameter with such a name is written `«data»` inside a clause.

The definitions behind `specs` live in AnTT files. Here is `larger`, which `max` above uses:

```text
from Prim.Native.Nat use ℕ
from native.Bool use ltb
from std.Bool use cond

abbrev pub larger : ℕ → ℕ → ℕ
larger x y = cond (ltb x y) y x
```

Use `abbrev pub` so clauses can name the definition and proofs can see through it.

## References: `.now`, `.old`, `.new`

A contract needs a way to talk about state that changes during a call.

- For `x: &T`, `x.now` is the value it points to.
- For `x: &mut T`, `x.old` is the value at the call and `x.new` is the value when the borrow ends. For a `&mut [T]` both have the same length.
- For a `&pin const T`, it is `x.reference.now`.

```rust
pub fn push(&mut self, value: T)
    ensures { self.new ≡ self.old ++ [ value ] }
```

A read-only example from the upstream skill, combining `.now` with a named clause pair:

```rust
#[total]
pub fn find(items: &[u32], key: u32) -> Option<usize>
    ensures hit { (i : ℕ) → result ≡ Some i → item_at items.now i ≡ Some key }
    ensures miss { result ≡ None → (i : ℕ) → item_at items.now i ≢ Some key }
{
    let mut i = 0;
    while i < items.len() {
        if items[i] == key {
            return Some(i);
        }
        i += 1;
    }
    None
}
```

## Attributes: panics, termination and IO

With no contract at all, a function is still proved free of undefined behavior, and it does no IO except through its arguments or a static. It may panic or loop forever. Attributes strengthen that.

| Attribute | Promise |
|---|---|
| (none) | No UB, no IO of its own. May panic or never return. |
| `#[never_panics]` | Does not panic. |
| `#[total]` | Does not panic and terminates, assuming no thread is starved. A system call may block, so total code does no IO. |
| `#[unconfined]` | May exit and do any IO, such as `println!`. |
| `#[partial]` | Opts a function out of a crate-wide `#![total]`. |

Crate defaults go on the root: `#![total]` or `#![never_panics]`. A function's own `total_if { .. }` or `panics_only_if { .. }` replaces the default with a condition, and `#[partial]` cancels `#![total]`, even on `main`. Crates in the Rust dialect (a `.rs` root, or `#![dialect(Rust)]` with a plain `main`) are generally unconfined, so they can do IO anywhere.

Two consequences catch people coming from Rust:

- A `main` that calls `println!` must be `#[unconfined]`, so it cannot be total and cannot have an `ensures`. Put the contract on a function that `main` calls.
- On a generic function, each mark assumes the same of its bounds' methods. If the function calls none of them, write `total_if { ⊤ }` and `panics_only_if { ⊥ }` instead of the mark, so callers need not prove anything about the bounds.

Conditional versions look like this, from the `counter` example:

```rust
fn count<Brand>(
    locked: &Mutex<Tally<Brand>, Leveled>,
    atomic: &AtomicCounter,
    shares: (Part<Brand>, Share),
) -> (Part<Brand>, Share)
    requires { specs.AreUnused atomic.now shares }
    ensures { result ≡ specs.counted 50 shares }
    total_if { specs.MayLock locked.now this-call.lock_limit }
    panics_only_if { ⊥ }
```

Here `this-call.lock_limit` bounds what a total call may wait for, which is how leveled mutexes rule out deadlock.

## Invariants and models

Types carry contracts too. A **ghost field** states an invariant, and an **`impl Model`** says what clauses see instead of the raw fields.

```rust
use std::marker::Model;

#[derive(Drop)]
pub struct Even {
    n: u8,
    ghost even: { n % 2 ≡ 0 },
}

impl Model for Even {
    ghost Value = { ℕ };
    ghost Even = { λ n. n };
}

impl Even {
    #[total]
    pub fn new() -> Even
        ensures { result ≡ 0 }
    {
        Even { n: 0 }
    }
}
```

- The ghost field `even` exists only in proofs. Building a value, writing a field or lending one mutably creates a goal to re-establish it, and any code holding an `Even` may assume it.
- `Value = { ℕ }` says contracts see an `Even` as a number, and the variant line `Even = { λ n. n }` computes that number from the fields (`λ n. n` is like `|n| n`). That is why `new` can say `result ≡ 0`.

A model can map a whole structure. From the `vec/app` test, a tree whose clauses see an AnTT `Node`:

```rust
#[derive(Drop)]
#[total]
struct Node {
    value: u8,
    children: Vec<Node>,
}

impl Model for Node {
    ghost Value = { specs.Node };
    ghost Node = { λ value children. specs.node value children };
    ghost any = { specs.node 0 [] };
}
```

Traits can have ghost members, which their clauses name and each impl defines. An impl cannot add clauses of its own, so put them on the trait:

```rust
pub trait Score {
    ghost value: { Self → ℕ };

    fn score(&self) -> u8
        ensures { result ≡ value self.now };
}

impl Score for Card {
    ghost value = { λ it. it.rank };

    fn score(&self) -> u8 {
        self.rank
    }
}
```

If an invariant mentions a type parameter's values (for example `length items`), the crate must also prove an `X-is_parametric` goal in `Invariants.antt`.

## `prove!`: stating a fact once

When several goals need the same fact, state it in the body:

```rust
let (left, right) = (a / 2, b / 2);
prove! { left + right < 256 };
left + right
```

This adds a goal named `prove`, and later goals can use it as `known.prove`. It never runs and is not part of the contract. Inside `prove!`, `args.a` names an argument as it was on entry.

## Loop invariants and measures

The compiler cannot guess what a loop maintains. You give each loop an invariant, and in total code each `while` or `loop` also needs a measure (a natural number that strictly decreases). Both go in `proofs/Invariants.antt`, not in the `.rt` file.

```rust
#[total]
fn count_above(readings: &[u32], limit: u32) -> usize
    ensures { result ≡ specs.above limit readings.now }
{
    let mut count = 0;
    for &x in readings {
        if x > limit {
            count += 1;
        }
    }
    count
}
```

```text
from RattleGenerated.Prelude use ThisTarget
mod invariants ⦃this_target : ThisTarget⦄ where

from Rattle.spikes.crate.given use count_above-given
from Rattle.spikes.specs use above
from Prim.Native.Nat use ℕ, ◌+◌, ◌-◌, ◌≤◌
from native.List use length, take
from std.Path use ◌≡◌

abbrev pub count_above {𝓁} : count_above-given {𝓁, _}
count_above = record {
  loop-x = λ now. (now.count + above now.limit now.x-iterator ≡ above now.limit now.readings.now) × (now.count + length now.x-iterator ≤ length now.readings.now);
}
```

Naming rules worth memorising:

- A loop is named after its `for` variable or the first variable in its condition (`loop-x`, `loop-index`). A label such as `'scan:` names it instead.
- In a `for` over a slice or `Vec`, `now.x-iterator` is the list still to come.
- In an invariant a `&` variable is `now.xs.now`, but in a measure it is just `now.xs`. For a `&mut`, `now.v.old` is the current value and `now.args.v.old` the value on entry.
- The second half of the invariant above is there only to show that `count` cannot overflow. A loop keeps only what its invariant says.

A `while` loop with a measure, from `vec/app`:

```text
abbrev pub impl-Node-sum {𝓁} : impl-Node-sum-given {𝓁, _}
impl-Node-sum = record {
  loop-index = λ now. now.total + sum_from now.index (children now.self.now) ≡ sum now.self.now;
  loop-index-measure = λ now. length (children now.self) - now.index;
}
```

Total recursive functions give a size instead, as `abbrev pub f-size`, and a recursive type with a total derived drop gives `T-impl-Drop-drop-size` in the same file.

## Operators create obligations

Rattle does not check arithmetic or indexing at run time. Each of these creates a proof goal:

| You write | You prove |
|---|---|
| `a + b`, `a - b`, `a * b`, `-a` | No overflow |
| `a / b`, `a % b` | `b ≠ 0` and the quotient does not overflow |
| `a << n`, `a >> n` | `0 ≤ n` and `n` is less than the bit width |
| `a[i]` | `i` is in bounds |
| `&a[i..j]` | The range fits and, for text, falls on character boundaries |
| `n as u8` | The value fits. Without `#![targets("x86_64-linux")]`, goals must also hold for a 32-bit `usize`. |
| `f32`/`f64` arithmetic | The result is not NaN |

Use `wrapping_add` and friends for wrapping, and `std::num::MaybeNan<f64>` to allow NaN. Only the operators and `f64::sqrt` rule out NaN, so `mul_add`, `hypot` or an iterator's `sum` can still produce one.

## Closure contracts and `Unconditional`

Closures have contracts too. Their clauses follow the result type, and the body becomes a block:

```rust
let next = |n: u8| -> u8
    requires { n < 9 }
    ensures { result ≡ n + 1 }
{ n + 1 };
```

Calling an `F: Fn(u8)` therefore creates a goal for the closure's precondition (`F-FnMut.pre` and so on). If you want to accept only closures that can always be called, add `Unconditional`:

```rust
fn twice<F: Fn() -> u8 + Unconditional + Drop>(function: F) -> u8 {
    function().wrapping_add(function())
}
```

Callers may then pass only closures with no `requires`. A function passed by name acts as a closure whose `pre` and `post` are its `requires` and `ensures`. Closures that cross threads can carry their own clauses, as in the `counter` example's `thread::join` arguments. A closure keeps its crate's mark even inside a function with `panics_only_if`, so to let one panic give it its own: `|it| panics_only_if { ⊤ } { check(it) }`.

## Trait laws

A handwritten `PartialEq`, `Eq`, `PartialOrd` or `Ord` must prove that it is lawful (for example, that the order is transitive). The function the impl computes is stated in `specs/Impls.antt`, and the laws are proved in `proofs/Impls.antt`. From the `dialect/earliest` test, where `Ord for Job` orders by `due` in reverse:

```text
abbrev pub impl-Ord-for-Job-cmp : Job → Job → cmp.Ordering
impl-Ord-for-Job-cmp x y = cmp.nat_cmp y.due x.due
```

```text
pub impl-Ord-for-Job-total : cmp.IsTotalOrder impls.impl-Ord-for-Job-cmp
impl-Ord-for-Job-total = laws.total_on (λ (job : Job). job.due) (laws.backward laws.nat_total)
```

Derived comparisons need none of this. A type that needs more than one order can use a named impl, such as `impl Ord for Point as ByX`.

## What a contract cannot rule out

A verified contract is strong, but it has edges:

- **Stack overflow.** No contract rules it out. The process dies silently with `SIGTRAP`.
- **Heap exhaustion.** Only a special limit (a `spec` with `limited_to`, or `specs/Allows.antt`) rules out the heap's abort, and only for code that uses the `try_` methods.
- **Panics in general.** Without `#[never_panics]` or `#[total]`, a function may still panic, and a panic aborts with `SIGILL` without running destructors.
- **Generic layout limits.** A generic type that is too large, nests too deeply or contains itself may compile and abort at run time, even in a verified program.
- **Library gaps.** Most of the library is proved safe but lacks functional contracts, so you cannot prove claims that depend on, say, what some iterators yield.
- **Hashes.** A claim like `result ≡ file ⊎ Collision` is vacuous if `Collision` only says that some two inputs collide. Name the inputs: `result ≡ file ⊎ Collide result file`.
- **Weak contracts.** A contract can be too weak and still prove. Break the body on purpose and check that the build refuses it.

## Sources

- [rattle/docs/GUIDE.md](https://github.com/anthropics/rattle/blob/main/rattle/docs/GUIDE.md)
- [rattle/docs/REFERENCE.md](https://github.com/anthropics/rattle/blob/main/rattle/docs/REFERENCE.md)
- [rattle/compiler/proving/statements/README.md](https://github.com/anthropics/rattle/blob/main/rattle/compiler/proving/statements/README.md)
- [rattle/library/core/README.md](https://github.com/anthropics/rattle/blob/main/rattle/library/core/README.md)
- [skills/rattle/SKILL.md](https://github.com/anthropics/rattle/blob/main/skills/rattle/SKILL.md)
- [rattle/tests/programs/vec/app/src/main.rt](https://github.com/anthropics/rattle/blob/main/rattle/tests/programs/vec/app/src/main.rt)
- [rattle/tests/programs/vec/app/proofs/Invariants.antt](https://github.com/anthropics/rattle/blob/main/rattle/tests/programs/vec/app/proofs/Invariants.antt)
- [rattle/tests/programs/counter/src/main.rt](https://github.com/anthropics/rattle/blob/main/rattle/tests/programs/counter/src/main.rt)
- [rattle/tests/runner/stack/src/lib.rt](https://github.com/anthropics/rattle/blob/main/rattle/tests/runner/stack/src/lib.rt)
- [rattle/tests/dialect/earliest/specs/Impls.antt](https://github.com/anthropics/rattle/blob/main/rattle/tests/dialect/earliest/specs/Impls.antt)
- [rattle/tests/dialect/earliest/proofs/Impls.antt](https://github.com/anthropics/rattle/blob/main/rattle/tests/dialect/earliest/proofs/Impls.antt)
