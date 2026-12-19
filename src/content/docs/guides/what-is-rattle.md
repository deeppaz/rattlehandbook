---
title: What is Rattle?
description: "Rattle is a Rust-like, dependently typed language whose programs carry proofs checked down to the x86-64 executable. Status, goals and limits explained."
---

**Rattle is a Rust-like programming language where each function can carry a contract, and the compiler proves that the code meets it, all the way down to the bytes of the x86-64 Linux executable.** It was published as a research preview at [github.com/anthropics/rattle](https://github.com/anthropics/rattle) under the Apache License 2.0.

*Last checked against the repository: 19 December 2026.*

## Who makes Rattle and what is its status?

The repository is published by Anthropic and is marked "Research preview. Not maintained and not accepting contributions." Its README also warns that Rattle is not security audited and should not be used to deploy or verify untrusted code. Treat it as a research artifact you can learn from and experiment with, not a production toolchain.

## What problem does Rattle try to solve?

Rattle aims to let you write fast, low-level, general-purpose programs with strong, machine-checked correctness guarantees and a small trusted base. The project's stated motivation is that formal verification becomes critical when language models write most code: a model can write both the code and the proof, and a checker decides whether the proof holds.

The three stated goals are:

- **Correctness:** end-to-end verification of programs, down to the executable's bytes. Memory safety comes by default; full functional correctness is available when you write contracts.
- **Fast compilation:** a target of 10x faster debug builds than Rust and under 100 ms from edit to binary in incremental mode.
- **Fast binaries:** a verified, self-hosted O3 backend that aims to compete with LLVM O3.

## How does Rattle verify a program?

You annotate functions with `requires` (what the caller must prove) and `ensures` (what the function guarantees). Those clauses are written in **AnTT**, a dependently typed proof assistant that ships in the same repository.

```rust
#[total]
pub fn at(&self, index: usize) -> &T
    requires { index < length self.now }
    ensures { specs.IsAt self.now index result.now }
{
    unsafe { &*self.buffer.as_ptr().add(index) }
}
```

This `Vec` accessor has no runtime bounds check: every caller has to prove the index is in bounds. The compiler turns each function into proof obligations over its MIR (the intermediate representation), discharges routine ones from the borrow checker, and leaves the rest to tactics or handwritten proofs. The verified backend then carries the theorem from MIR to the executable.

## How is Rattle different from Rust?

The syntax, type system, MIR and standard library follow Rust closely, so Rust developers will feel at home. The main differences:

- Overflow, out-of-bounds indexing, division by zero and NaN results are **proof obligations**, not runtime checks.
- Types are **linear by default**; you derive `Drop` to get Rust's usual behavior.
- Panics **abort** the process (no unwinding).
- `unsafe` code is verified too, so a verified program without foreign code has no undefined behavior.
- There is a **Rust dialect** (`#![dialect(Rust)]` or `.rs` files) that lets ordinary Rust-style code get memory-safety proofs without writing contracts.

See the [cheatsheet](/reference/cheatsheet/) for a side-by-side table.

## What is AnTT?

AnTT is the proof assistant used for Rattle's contracts and proofs. It implements a Cartesian cubical type theory and is similar in spirit to Lean or Agda. The repository also includes a translation of most of Lean's Mathlib into AnTT. Read [AnTT basics](/guides/antt-basics/) for a practical introduction.

## What can Rattle not do yet?

- It only targets **x86-64 Linux** (no glibc).
- There are **no prebuilt binaries**: you bootstrap the compiler from source, which takes four to six hours on 12 cores. See [Install and build](/guides/install/).
- The language and standard library are incomplete (no `static mut`, `union`, procedural macros, build scripts or package manager, among others).
- A verified program can still abort on stack or heap exhaustion.
- Calls to C take their contract as an axiom; no theorem covers the resulting executable.
- The trusted base includes the front end (source to MIR), AnTT's implementation, and a model of x86 and Linux whose match with real hardware is tested, not proved.

## What demos ship with Rattle?

The repository includes a verified compiler for a small expression language, a verified zlib decompressor reported at about 1.5x the speed of libdeflate in a preliminary benchmark, and a verified ray tracer. On the AnTT side it includes most of Mathlib and a checked translation of a Lean proof of the Generalized Riemann Hypothesis (not yet peer reviewed, per the README).

## Sources

- [README.md](https://github.com/anthropics/rattle/blob/main/README.md)
- [rattle/README.md](https://github.com/anthropics/rattle/blob/main/rattle/README.md)
- [rattle/docs/GUIDE.md](https://github.com/anthropics/rattle/blob/main/rattle/docs/GUIDE.md)
- [rattle/docs/THREAT_MODEL.md](https://github.com/anthropics/rattle/blob/main/rattle/docs/THREAT_MODEL.md)
