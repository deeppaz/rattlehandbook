---
title: Rattle FAQ
description: "Quick answers about Rattle: what it is, how to install it, Rattle vs Rust, what AnTT is, whether it is production ready, and which platforms it supports."
faq: true
---

*Short answers to the questions developers ask most about Rattle. Last checked: 19 December 2026.*

## What is Rattle?

Rattle is a Rust-like, dependently typed programming language from Anthropic, released as a research preview in December 2026. Functions carry `requires` and `ensures` contracts, and the compiler proves the program meets them down to the x86-64 executable. [More](/guides/what-is-rattle/).

## Is Rattle production ready?

No. The repository is marked as a research preview that is not maintained, not accepting contributions and not security audited, and its README asks you not to use it for production. Use it to learn and experiment.

## How do I install Rattle?

You bootstrap it from source on x86-64 Linux with AVX2: clone the repo, add the musl Rust target, and run `./bootstrap.sh` in the `rattle/` folder. It takes four to six hours on 12 cores with 32 GiB of RAM. [Step by step](/guides/install/).

## Are there prebuilt Rattle binaries or a Docker image?

Not officially. As of 19 December 2026 the repository ships no prebuilt binaries and no official container image, so everyone builds from source. This handbook has a [Dockerfile](/guides/install/#can-i-build-rattle-in-docker) that runs the bootstrap inside a container.

## Does Rattle run on macOS or Windows?

No. The only supported target and host is x86-64 Linux (without glibc in the produced binaries). On macOS or Windows, use a Linux VM or a cloud machine.

## What is the difference between Rattle and Rust?

Rattle keeps Rust's syntax, ownership and borrowing, but replaces runtime checks with proofs: overflow, bounds, division by zero and NaN become proof obligations. Types are linear unless they derive `Drop`, panics abort without unwinding, and `unsafe` code is verified too. [Full table](/reference/cheatsheet/).

## Can I use existing Rust code in Rattle?

Partly. The Rust dialect (`#![dialect(Rust)]` or `.rs` files) accepts ordinary Rust-style code and proves it memory safe, often with no proof effort. There is no package manager, procedural macros or build scripts, so crates.io dependencies don't carry over.

## What is AnTT?

AnTT is the dependently typed proof assistant in which Rattle's contracts and proofs are written. It implements a Cartesian cubical type theory and is similar to Lean or Agda. [AnTT basics](/guides/antt-basics/).

## Do I have to write proofs by hand?

Often not for routine code. The compiler discharges many obligations from the borrow checker, a default tactic can close simple goals, and the Rust dialect gives memory safety without contracts. Raw pointer code and some safe code still need handwritten proofs in separation logic.

## How fast does Rattle compile?

The project's stated goal is debug builds 10x faster than Rust and under 100 ms from edit to binary in incremental mode. Bootstrapping the compiler itself is the slow part (hours, once).

## Can AI agents write Rattle?

That is a stated design goal: the project expects models to write code and proofs while the checker decides. The repository includes two Agent Skills (for Rattle and AnTT) that you can copy into your AI tool's skills folder.

## Who runs this site?

Rattle Handbook is an independent community guide. It is not affiliated with Anthropic. Facts are checked against the public repository and each page links its sources.
