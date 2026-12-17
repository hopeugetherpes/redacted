# Upstream cryptographic source

REDACTED includes the complete tracked source tree of [libsodium.js 0.8.4](https://github.com/jedisct1/libsodium.js/tree/0.8.4), commit `2830fcf2ce8cefd3fdc7e1efc9fc1cee1d2d95b7`, with its libsodium git submodule replaced by the complete tracked C source tree at commit `33cc75ab1565d9dcbe808354191bd572ad6b64d0`. No external submodule or fork is needed. Original copyright and ISC license notices are preserved, including those in individual files. Git history itself is not copied.

`runtime/` contains the sumo ESM distribution from that exact snapshot, with just the wrappers' bare `libsodium-sumo` import changed to a relative local import. The project uses this distribution and does not download cryptographic packages in production or at build time. Source snapshots are included for audit and upstream rebuilds; the browser binaries are upstream artifacts, not rebuilt independently by this project. The upstream Makefile documents its Emscripten compilation workflow.

`web/sodium/` is not a second runtime source. `scripts/build.mjs` copies `runtime/` into the deployment. The runtime LICENSE includes both upstream notices. The project's CC0 dedication does not alter third-party ISC licenses.
