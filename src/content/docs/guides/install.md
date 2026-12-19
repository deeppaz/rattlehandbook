---
title: How to install and build Rattle
description: "How to install Rattle: hardware and OS requirements, bootstrapping the compiler from source (4 to 6 hours), running your first proof, and fast unproved builds."
---

**There is no installer or prebuilt binary for Rattle. You bootstrap the compiler from source on x86-64 Linux, which takes about four to six hours on a 12-core machine with 32 GiB of RAM.** After that, rebuilding is much faster.

*Last checked against the repository: 19 December 2026.*

## What do I need before installing Rattle?

| Requirement | Detail |
|---|---|
| OS and CPU | x86-64 Linux with **AVX2** (the only supported target) |
| Memory | 16 GiB to write programs; **32 GiB** to bootstrap the compiler |
| Disk | About 10 GB (allow 100 GB if you run the full test suite) |
| Tools | `gcc`, [rustup](https://rustup.rs), [Bazelisk](https://bazel.build/install/bazelisk) installed as `bazel`, Bash 4.4+, GNU coreutils 8.31+ |
| Network | Needed during the build |

macOS and Windows are not supported as hosts. On those systems, use a Linux VM or a cloud machine with enough cores and memory.

## How do I build the Rattle compiler from source?

Clone the repository and run the bootstrap script from the `rattle/` folder. The x86 model must be present in `../x86-model`, which it is in a normal clone.

```bash
git clone https://github.com/anthropics/rattle.git
cd rattle/rattle
(cd ../antt && rustup target add x86_64-unknown-linux-musl)
./bootstrap.sh
```

The compiler ends up in `build/rattle`.

### What does the bootstrap actually do?

1. **Build AnTT** with Cargo. AnTT can both check proofs and run programs.
2. **Build a first compiler**: AnTT runs a small Rattle compiler written in AnTT, which compiles the real compiler's source.
3. **Self-host**: the compiler rebuilds itself four more times, and the last two O3 builds must match byte for byte.

### Is it stuck? How long is normal?

A healthy run can be **silent for an hour**. It also prints a harmless note that some functions aren't compiled. Plan for four to six hours on 12 cores; fewer cores means longer.

### How do I rebuild after editing the compiler?

```bash
./bootstrap.sh build/rattle
```

This rebuilds from your existing compiler in about 45 minutes.

## How do I check that Rattle works?

From the `rattle/` folder:

```bash
echo hello | bazel run //tests/programs/cat   # prove a program that copies its input, then run it
bazel test //tests/runner/stack:stack_test    # run a crate's #[test] functions
```

The first build checks the logic and the standard library, which takes about 5 minutes on 12 cores. Later builds reuse that work.

## How do I iterate quickly without proofs?

`rattle build --unproved` skips every proof and does not need Bazel. It also supports `--incremental` and `--watch`. Rattle gives **no guarantees** for these builds, and even safe code can corrupt memory, so use them only for fast feedback.

```bash
bazel build --output_groups=code //library/{core,os,access,heap,global,alloc,std}
build/rattle build --unproved --crate-name bank --output build/bank \
    --library-crates core,os,access,heap,global,alloc,std \
    $(for c in core os access heap global alloc std; do echo $c=bazel-bin/library/$c/$c.rti; done) \
    bank=tests/first_programs/bank/src/main.rt,core,std
build/bank
```

For verified builds, `bazel run //PACKAGE:NAME.dev` only rechecks what changed, and `-- --only PREFIX` narrows it to certain functions. You still need a normal build to verify the whole program.

## How do I use Rattle from my own project?

Rattle is driven by Bazel. Your own Bazel module depends on the `rattle` module and points at your clone:

```python
# MODULE.bazel
bazel_dep(name = "rattle")
local_path_override(
    module_name = "rattle",
    path = "/path/to/rattle/rattle",
)
```

```python
# BUILD.bazel
load("@rattle//bazel:rules.bzl", "rattle_binary")

rattle_binary(
    name = "program",
    deps = ["@rattle//library/std"],
)
```

Copy the repository's `.bazelversion` into your module too, and put your code in `src/main.rt`. The repository's `tests/outside` folder is the working reference for this setup. Continue with [your first verified program](/guides/first-program/).

## Can I build Rattle in Docker?

Yes, if you build the image yourself. There is no official image and no prebuilt one from this handbook yet, because the bootstrap needs 4 to 6 hours on 12 cores and 32 GiB of memory. The handbook's [Dockerfile](https://github.com/deeppaz/rattlehandbook/blob/main/docker/Dockerfile) installs rustup and Bazelisk, fetches a pinned upstream commit and runs `./bootstrap.sh`. It has not been run end to end yet, so treat it as a starting point.

```sh
git clone https://github.com/deeppaz/rattlehandbook
cd rattlehandbook
docker build -t rattle -f docker/Dockerfile docker
docker run --rm -it rattle
```

The host still has to be x86-64 with AVX2, and Docker needs at least 32 GiB of memory for the build.

## How long does the full test suite take?

The tests run unverified programs, so run them in a sandbox. Expect about 90 minutes and 45 minutes on 12 cores for the two commands below, with 32 GiB of memory and 100 GB of disk.

```bash
bazel test --define checked=off //...              # tests, plus proofs of logic, library and examples
bazel test //compiler:proved //compiler:verdicts   # the compiler's own proofs
```

## Sources

- [rattle/README.md](https://github.com/anthropics/rattle/blob/main/rattle/README.md) (Getting started, Building from source, Building without proofs, Testing)
- [rattle/docs/GUIDE.md](https://github.com/anthropics/rattle/blob/main/rattle/docs/GUIDE.md) (Setting up a crate)
- [rattle/tests/outside](https://github.com/anthropics/rattle/tree/main/rattle/tests/outside)
