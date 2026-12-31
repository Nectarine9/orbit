#!/bin/sh
set -eu
mkdir -p dist
"${ZIG:-zig}" c++ -target wasm32-freestanding -nostdlib -fno-exceptions -fno-rtti -ffp-contract=off -O3 -msimd128 -c scene.cpp -o dist/scene.o
"${ZIG:-zig}" wasm-ld --strip-all --no-entry --export=render --export-memory --allow-undefined dist/scene.o -o dist/scene.wasm
node -e "console.log(WebAssembly.Module.imports(new WebAssembly.Module(require('fs').readFileSync('dist/scene.wasm'))))"
g++ -O3 -ffp-contract=off native.cpp -l:libwebp.so.7 -o dist/native
node pack.mjs
