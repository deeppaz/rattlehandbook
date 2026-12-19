---
title: Cheatsheet
description: "Dense Rattle reference tables: crate layout, Bazel rule attributes, CLI commands, contract attributes, AnTT symbols, proof obligations and Rattle vs Rust differences."
---

One page of tables for day-to-day Rattle work. Everything here reflects the research preview released in December 2026, and upstream notes that contract syntax is still changing. Follow the Sources links when in doubt.

## Crate layout

| Path | Holds |
|---|---|
| `src/` | Code and contracts in `.rt` files. Contract-free code may use `.rs` (Rust dialect). Root is `src/main.rt` or `src/lib.rt`. |
| `specs/` | AnTT definitions that contracts use. `specs/Lib.antt` exports what clauses see as `specs.NAME`. |
| `specs/Impls.antt` | The functions that handwritten `PartialEq`/`Ord` impls compute |
| `specs/Allows.antt` | Optional limits on what many functions may do |
| `proofs/` | AnTT proofs. `proofs/Lib.antt` holds the default tactic. |
| `proofs/Invariants.antt` | Loop invariants, measures, `f-size` for recursion, ghost arguments of calls |
| `proofs/Impls.antt` | Proofs of trait laws |
| `lemmas/` | Proofs other crates may import (listed by `specs/Lemmas.antt`) |
| `BUILD.bazel` | One `rattle_library` or `rattle_binary` rule |

A folder `NAME` inside `specs/`, `proofs/` or `lemmas/` needs a sibling `NAME.antt` with a `pub mod` line per file. To read what a crate promises, read its contracts, `specs/` and whatever they import. You can skip `proofs/`, since AnTT checks them.

```python
load("@rattle//bazel:rules.bzl", "rattle_binary")

rattle_binary(
    name = "program",
    deps = ["@rattle//library/std"],
)
```

The rule name is the crate name (must be an identifier, not a keyword). A second rule for the same source needs a dotted name such as `program.o3`.

## Bazel rule attributes

Common attributes of `rattle_binary` and `rattle_library`. The full list is in `bazel/rules.bzl` and `bazel/proofs.bzl`.

| Attribute | Effect |
|---|---|
| `deps` | Crates it depends on |
| `test_deps` | Crates only its tests use |
| `o3` | Release build (default is a dev build) |
| `whole_program` | With `o3`, optimizes all crates as one |
| `profile` | With `o3`, a profile file that guides the optimizer |
| `fuel` | Dev build's optimization budget. `fuel = 0` inlines nothing (better debugging). |
| `stack_size` | Stack size in bytes, when `ulimit -s` is too large |
| `processor` | Which processor's `asm fn`s run their code |
| `const_eval` | Needed when a constant/static calls the library (`AtomicUsize::new(0)`, `size_of`), or for `thread_local!` |
| `crate_edition`, `crate_features`, `crate_env`, `debug_assertions` | Settings for the crate's `.rs` files |
| `proved` | `False` skips its proofs and its deps' proofs. No guarantees, and proved crates cannot depend on it. |
| `unproved` | Modules the crate's theorem leaves out |
| `unproved_tests` | Test modules that are not proved |
| `axioms` | Axioms its specs and proofs may use, such as `["Prim.Axiom.lem", "Prim.Axiom.ac"]`. Every crate above must list them too. |
| `logic` | A `rattle_logic` target, for importing other AnTT libraries |
| `sliced` | Each verdict takes only reached items (faster for large libraries) |
| `large`, `proof_megabytes` | Reserve more memory for proof steps |
| `threads` | Threads per step, for large crates |
| `table_space` | Address space reserved for generic-code tables (default 256 MiB; `rattle_binary` only) |
| `needs_type_depth` | Proves the crate at this `max_type_depth`, so its theorem holds from that depth up (default: the build's depth) |

## Commands

| Command | What it does |
|---|---|
| `./bootstrap.sh` | Builds the compiler from source (AnTT via Cargo, then self-rebuilds). Takes 4 to 6 h on 12 cores, 32 GiB RAM. Output: `build/rattle`. |
| `./bootstrap.sh build/rattle` | Rebuilds from an existing compiler (about 45 min) |
| `bazel build //PKG:NAME` | Full build: compiles and verifies everything. Go by the exit status. |
| `bazel run //PKG:NAME` | Proves and runs a binary, e.g. `echo hello \| bazel run //tests/programs/cat` |
| `bazel run //PKG:NAME.dev` | Incremental recheck of what changed. Prints open goals, gives no verdict. |
| `bazel run //PKG:NAME.dev -- --only PREFIX` | Recheck only functions whose names start with `PREFIX` |
| `bazel run //PKG:NAME.tests.dev` | Incremental check of the crate's tests |
| `bazel test //tests/runner/stack:stack_test` | Runs a crate's `#[test]` functions (a `rattle_test` target; this is the repo's example) |
| `rattle build --unproved` | Builds without proofs, without Bazel. No guarantees, even for safe code. |
| `rattle build --unproved --incremental` | Stays running, rebuilds on each Enter |
| `rattle build --unproved --watch` | Rebuilds on every file change |
| `rattle build --fuel 0` | Inline nothing, for debugging |
| `rattle --help` | Lists compiler options and limits |
| `bazel build @antt_src//:antt` | Builds the standalone `antt` command |
| `--//bazel:max_type_depth=N` | Max generic type depth (default 128) |

Outputs: `NAME.verdict` is the verified executable, `bazel-bin/PKG/NAME` is a copy, and `NAME.verdict.axioms` lists axioms used. Both executables survive a failed build, so trust the exit status, not their presence.

## Contract attributes and clauses

| Syntax | Meaning |
|---|---|
| (no contract) | No UB, no IO of its own. May panic or never return. |
| `requires { P }` | Callers prove `P`. Not checked at run time. |
| `ensures { Q }` | `Q` holds if it returns. `result` is the return value. |
| `ensures NAME { .. }` | Named clause, goal `returns-clause-NAME` |
| `#[never_panics]` | Does not panic |
| `#[total]` | Does not panic and terminates. No IO. |
| `#[unconfined]` | May exit and do any IO (`println!`) |
| `#[partial]` | Opts out of `#![total]` |
| `#![total]`, `#![never_panics]` | Crate-wide default |
| `#![total(derives)]` | Default only for derives, constants and closures in statics |
| `total_if { C }` | Terminates if `C` holds |
| `panics_only_if { C }` | If it panics, `C` holds. `⊥` means never. |
| `ghost x: { T }` | Parameter only clauses see |
| `ghost f: { .. }` (in a struct) | Invariant on the fields |
| `canceled { .. }` | For `async fn`: holds if dropped before ready |
| `requires io`, `ensures io`, `always io` | Contracts about system calls (`io.old`, `io.new`, `io.log`) |
| `requires*`, `ensures*` | Raw memory taken or returned (proof by hand) |
| `spec { .. }` | Triples, e.g. `limited_to` to ban effects such as the heap's abort |
| `prove! { P };` | In a body: adds goal `prove`, later visible as `known.prove` |
| `ghost { from M use x };` | Import for clauses in a `.rt` file |

## AnTT symbols in clauses

| Symbol | Meaning |
|---|---|
| `≡`, `≢` | Equal, not equal |
| `×` | And (also a pair / product type) |
| `⊎` | Or |
| `→` | Implies, or function type |
| `¬` | Not |
| `⊤`, `⊥` | True, false (as propositions) |
| `true`, `false` | `Bool` values (not propositions) |
| `ℕ` | Natural numbers (`u8` to `u64`, `usize`). `-` stops at 0. |
| `ℤ` | Integers (signed types) |
| `<ℤ`, `≤ℤ`, `+ℤ`, `-ℤ`, `*ℤ` | Integer operators. `pos 5` is +5. Write -5 as `pos 0 -ℤ pos 5`. |
| `<`, `≤`, `>`, `≥`, `+`, `-`, `*`, `/`, `%`, `^` | Operators on `ℕ` (spaces around every operator) |
| `λ x. e` | Anonymous function, like `\|x\| e` |
| `(i : ℕ) → P` | For all `i`, `P` |
| `[ a ]`, `[]`, `x ∷ xs` | Singleton list, empty list, cons |
| `++` | List append |
| `length xs` | List length |
| `get_elem? xs i` | Optional element (needs an import) |
| `Some x`, `None` | Option constructors |
| `f a b` | Function application, like `f(a, b)` |
| `«data»` | Escapes a reserved word used as a name |
| `◌+◌` | How an operator is named in AnTT imports |

## Reference and state notation

| In a clause | Means |
|---|---|
| `x.now` | Value behind `x: &T` |
| `x.old` | Value behind `x: &mut T` at the call |
| `x.new` | Value when the `&mut` borrow ends |
| `x.reference.now` | Value behind a `&pin const T` |
| `result` | Return value |
| `args.a` | (In `prove!`) argument `a` as on entry |
| `this-call.lock_limit` | Total calls may only wait for things below this level |
| `io.old`, `io.new`, `io.log` | System calls so far, after return, all of `main`'s calls |
| `F-FnOnce.pre`, `F-FnOnce.post` | A closure's precondition and postcondition |
| `T-Drop.drop-total_if` | When `T`'s drop terminates |
| `types.NAME` | Generated definition of a type, variant or constant |
| `specs.NAME` | Your own spec from `specs/Lib.antt` |

In `Invariants.antt`: `now.x` is a variable's current value, `now.x-iterator` the rest of a `for` loop, `now.xs.now` a `&` (but plain `now.xs` in a measure), and `now.args.v.old` a `&mut` argument on entry.

## Obligations per operator

| You write | You prove |
|---|---|
| `a + b`, `a - b`, `a * b`, `-a` | No overflow |
| `a / b`, `a % b` | `b ≠ 0`, quotient does not overflow |
| `a << n`, `a >> n` | `0 ≤ n < bits` |
| `a[i]` | `i` in bounds |
| `&a[i..j]` | Range fits, on char boundaries for text |
| `n as u8` | Value fits |
| `f32`/`f64` arithmetic, `f64::sqrt` | Result is not NaN |
| A `requires` | Its proposition, at each call |
| Calling `F: Fn(..)` | The closure's `pre`, unless `F: Unconditional` |
| Writing a field of a type with a ghost field | The invariant again |
| A `while`/`loop` in total code | An invariant and a decreasing measure |
| Handwritten `PartialEq`/`Ord` | Its laws, in `proofs/Impls.antt` |
| `Simd` lane ops | Nothing: lanes wrap, may become NaN, integer division panics on zero |

Opt-outs: `wrapping_add` and friends, `std::num::MaybeNan<f64>`, `num::casts::FloatCast` (saturating).

## Type kinds

| Kind | Out of scope | Duplicate | Destructor |
|---|---|---|---|
| Linear (default) | Error. Must be consumed exactly once. | No | No |
| `Drop` (affine) | Dropped by compiler | No | Optional `fn drop(&mut self)` |
| `Copy` | Fine | Free `memcpy` | No |

- Type parameters are linear too, so generic code that drops a `T` needs `T: Drop`. Closures and `dyn`s as well: `impl Fn(u8) + Drop`, `Box<dyn S + Drop>`.
- `#[derive(Drop)]` gives Rust's usual behavior. `#[derive_where(Drop)]` skips the bounds on type parameters.
- Consume a linear value with a pattern that names all fields. A `for` loop drops its iterator, so take linear items with `while let`.
- A type with a linear field cannot implement `Drop`. Linearity does not prevent leaks (`Rc` cycles, statics, `Slot`).

## Rattle vs Rust

| Topic | Rust | Rattle |
|---|---|---|
| Overflow, bounds | Runtime check or wrap | Proof obligation, no runtime check |
| Panics | Unwind (by default) | Abort with `SIGILL`, no destructors run |
| Stack overflow | Signal with message | Silent `SIGTRAP` |
| Unsized types | `str`, `[T]`, `dyn Trait` | Not types. `&[T]`, `Box<dyn Trait>` are two-word library structs. |
| Drop | Every type affine | Linear by default |
| Generics | Always monomorphized | May compile once, sizes passed at run time (like Swift). Monomorphization is an optimization. |
| `Mutex` | `lock().unwrap()` | `lock()` with no unwrap. `Mutex<T, Leveled>` can prove no deadlock (only when `main` is `#[total]`). |
| `join()` | Returns `Result` | No `unwrap()` needed. Dropping a `JoinHandle` detaches. |
| Atomics | `Relaxed` is relaxed | `Relaxed` acts as acquire/release |
| Pinning | Library `Pin` | In the language: `&pin mut T`, `pin` fields. `Pin<&mut T>` is an alias. |
| Multiple impls | One per type and trait | Named impls: `impl Ord for Point as ByX` |
| Trait impls | Laws unchecked | Handwritten `Eq`/`Ord` must prove their laws |
| Targets | Many | x86-64 Linux only |
| Debug info | Full | Function names only, no line or unwind tables |

## What is missing

- **Language:** no `static mut`, `union`, `repr(packed)`, `repr(C)` on enums, `asm!`, `core::arch`, `include_bytes!`, procedural macros, build scripts or package manager. `GlobalAlloc`, `read_volatile` and `#[link]` are refused.
- **Standard library:** most types exist, rarer methods do not. Cannot start a process. No `mmap`, `mprotect` or `io_uring`.
- **Library contracts:** mostly proved safe, but few functional contracts yet.
- **FFI:** a foreign function's contract is an axiom, and no theorem covers the executable.
- **Proof generation:** some safe code is unsupported, some generated proofs fail to check, and very large crates can exceed AnTT's step limit.
- **Generic types:** oversized or too deeply nested types may compile and abort at run time.
- **Distribution:** no prebuilt binaries. You bootstrap the compiler yourself.

## Sources

- [rattle/README.md](https://github.com/anthropics/rattle/blob/main/rattle/README.md)
- [rattle/docs/GUIDE.md](https://github.com/anthropics/rattle/blob/main/rattle/docs/GUIDE.md)
- [rattle/docs/REFERENCE.md](https://github.com/anthropics/rattle/blob/main/rattle/docs/REFERENCE.md)
- [rattle/library/core/README.md](https://github.com/anthropics/rattle/blob/main/rattle/library/core/README.md)
- [rattle/compiler/proving/statements/README.md](https://github.com/anthropics/rattle/blob/main/rattle/compiler/proving/statements/README.md)
- [skills/rattle/SKILL.md](https://github.com/anthropics/rattle/blob/main/skills/rattle/SKILL.md)
- [rattle/bazel/rules.bzl](https://github.com/anthropics/rattle/blob/main/rattle/bazel/rules.bzl)
- [rattle/bazel/proofs.bzl](https://github.com/anthropics/rattle/blob/main/rattle/bazel/proofs.bzl)
