#!/usr/bin/env bash
# FFmpeg and libvpx are built from pinned upstream sources for this ZIP.
set -euo pipefail
out="$(realpath -m "${1:?usage: build-ffmpeg-win64.sh OUTPUT}")"
recipe="$(realpath "${BASH_SOURCE[0]}")"
scratch="$(mktemp -d)"
trap 'rm -rf -- "$scratch"' EXIT
cd "$scratch"

ff=ffmpeg-8.0.1.tar.xz
vpx=libvpx-1.15.2.tar.gz
zlib=zlib-1.4.tar.gz
curl -fLSs --retry 3 --max-time 120 "https://ffmpeg.org/releases/$ff" -o "$ff"
curl -fLSs --retry 3 --max-time 120 "https://codeload.github.com/webmproject/libvpx/tar.gz/refs/tags/v1.15.2" -o "$vpx"
curl -fLSs --retry 3 --max-time 120 "https://zlib.net/$zlib" -o "$zlib"
sha256sum -c <<'HASHES'
05ee0b03119b45c0bdb4df654b96802e909e0a752f72e4fe3794f487229e5a41  ffmpeg-8.0.1.tar.xz
26fcd3db88045dee380e581862a6ef106f49b74b6396ee95c2993a260b4636aa  libvpx-1.15.2.tar.gz
02dd159783677a749c04adbdd02b55b8a2bcc7e054f51b76b549199a916ad584  zlib-1.4.tar.gz
HASHES
tar -xf "$ff"
tar -xf "$vpx"
tar -xf "$zlib"
jobs="$(nproc)"
prefix="$scratch/vpx"
export CROSS=x86_64-w64-mingw32-
(
  cd libvpx-1.15.2
  ./configure --target=x86_64-win64-gcc --prefix="$prefix" \
    --enable-static --disable-shared --disable-examples --disable-tools --disable-docs --disable-unit-tests
  make -j "$jobs"
  make install
)
(
  cd zlib-1.4
  make -j "$jobs" -f win32/Makefile.gcc PREFIX="$CROSS" libz.a
  cp libz.a "$prefix/lib/"
  cp zconf.h zlib.h "$prefix/include/"
)
(
  cd ffmpeg-8.0.1
  export PKG_CONFIG_LIBDIR="$prefix/lib/pkgconfig"
  ./configure --prefix="$scratch/ffmpeg-prefix" --enable-cross-compile \
    --arch=x86_64 --target-os=mingw32 --cross-prefix="$CROSS" \
    --pkg-config=pkg-config --pkg-config-flags=--static \
    --disable-autodetect --disable-gpl --disable-nonfree --disable-version3 \
    --enable-zlib --extra-cflags="-I$prefix/include" \
    --extra-ldflags="-L$prefix/lib -static-libgcc -static-libstdc++" \
    --enable-shared --disable-static --enable-libvpx --disable-ffplay --disable-doc --disable-debug
  # No PNG decoder/encoder means browser frame capture cannot become a video.
  grep -qx '#define CONFIG_PNG_DECODER 1' config_components.h
  grep -qx '#define CONFIG_PNG_ENCODER 1' config_components.h
  make -j "$jobs"
  make install
  mkdir -p "$out/bin" "$out/licenses" "$out/source"
  cp "$scratch/ffmpeg-prefix/bin/"{ffmpeg.exe,ffprobe.exe,*.dll} "$out/bin/"
  # Carry the exact toolchain's threading DLL if FFmpeg imports it.
  LC_ALL=C "${CROSS}objdump" -p "$out/bin/"*.{exe,dll} > "$scratch/pe-imports.txt"
  if grep -Eqi 'DLL Name: libwinpthread-1\.dll' "$scratch/pe-imports.txt"; then
    thread_dll="$("${CROSS}gcc" -print-file-name=libwinpthread-1.dll)"
    test -f "$thread_dll"
    thread_dll="$(realpath "$thread_dll")"
    owner="$(dpkg-query -S "$thread_dll" | sed 's/: .*//' | head -1)"
    test -n "$owner"
    cp "$thread_dll" "$out/bin/libwinpthread-1.dll"
    cp "/usr/share/doc/${owner%%:*}/copyright" "$out/licenses/mingw-w64-copyright.txt"
    dpkg-query -W "$owner" >> "$out/source/toolchain.txt"
    LC_ALL=C "${CROSS}objdump" -p "$out/bin/libwinpthread-1.dll" >> "$scratch/pe-imports.txt"
  fi
  if grep -Ei 'DLL Name: (libgcc_s[^ ]*|libstdc\+\+-6|libssp-0)\.dll' "$scratch/pe-imports.txt"; then
    echo 'Unexpected shared GCC runtime in the portable package.' >&2
    exit 1
  fi
  cp COPYING.LGPLv2.1 LICENSE.md "$out/licenses/"
  cp "$scratch/libvpx-1.15.2/LICENSE" "$out/licenses/libvpx-LICENSE"
  cp "$scratch/libvpx-1.15.2/PATENTS" "$out/licenses/libvpx-PATENTS"
  cp "$scratch/zlib-1.4/LICENSE" "$out/licenses/zlib-LICENSE"
  cp "$scratch/$ff" "$scratch/$vpx" "$scratch/$zlib" "$recipe" "$out/source/"
  printf 'Toolchain: %s\n' "$("${CROSS}gcc" --version | head -1)" >> "$out/source/toolchain.txt"
  nasm -v >> "$out/source/toolchain.txt"
)
