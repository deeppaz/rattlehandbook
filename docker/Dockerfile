# Builds the Rattle compiler from source inside a container.
# Independent community file from rattlehandbook.com. Not affiliated with Anthropic.
#
# Needs an x86-64 host with AVX2. Upstream says the bootstrap takes 4 to 6 hours
# on 12 cores with 32 GiB of memory. Give Docker at least that much memory.
#
#   docker build -t rattle -f docker/Dockerfile docker
#   docker run --rm -it rattle
#
# Pin a different upstream commit with --build-arg RATTLE_REF=<commit>.

FROM ubuntu:24.04

ARG RATTLE_REF=3237c1496bb7566637d2bacf51c67d8c984d4e56

ENV DEBIAN_FRONTEND=noninteractive

RUN apt-get update && apt-get install -y --no-install-recommends \
      bash ca-certificates coreutils curl git gcc g++ make python3 unzip zip \
    && rm -rf /var/lib/apt/lists/*

RUN curl -fsSL -o /usr/local/bin/bazel \
      https://github.com/bazelbuild/bazelisk/releases/latest/download/bazelisk-linux-amd64 \
    && chmod +x /usr/local/bin/bazel

RUN useradd -m rattle
USER rattle
WORKDIR /home/rattle

ENV PATH=/home/rattle/.cargo/bin:$PATH
RUN curl -fsSL https://sh.rustup.rs | sh -s -- -y --default-toolchain none --profile minimal

RUN git init src && cd src \
    && git remote add origin https://github.com/anthropics/rattle \
    && git fetch --depth 1 origin ${RATTLE_REF} \
    && git checkout FETCH_HEAD

WORKDIR /home/rattle/src/rattle
RUN (cd ../antt && rustup target add x86_64-unknown-linux-musl) && ./bootstrap.sh

ENV PATH=/home/rattle/src/rattle/build:$PATH
CMD ["bash"]
