#!/bin/sh
# Use a fresh work folder and an offline NuGet package source.
set -eu
: "${V:?New build folder}" "${F:?Folder containing official.zip and node.zip}" "${SOURCE:?HunterPie source ZIP}" "${PACKAGES:?NuGet source}" "${CHROME:?Headless Chromium}"
export V F SOURCE PACKAGES CHROME
export DOTNET_CLI_TELEMETRY_OPTOUT=1 DOTNET_GENERATE_ASPNET_CERTIFICATE=false DOTNET_NOLOGO=1
j=src/journal
p=$j/portable
mkdir -p "$V"
mkdir "$V/stage"
python3 -B -X utf8 "$j/build.py" "$V"
python3 -B -X utf8 "$j/bridge/build_modules.py" "$SOURCE" "$V/stage" "$PACKAGES"
V="$V/stage" node "$j/installer/brand.cjs"
node --test "$j/test.cjs" "$p/host-test.cjs"
python3 -B -X utf8 "$p/test-preferences.py" "$F/official.zip" "$V"
python3 -B -X utf8 "$p/pack.py" "$V/stage" "$F"
dotnet publish "$p/Riftbound.csproj" -c Release -p:PortableAssets="$V/stage" \
  --artifacts-path "$V/artifacts" --source "$PACKAGES" -o "$V/publish" --disable-build-servers
python3 -B -X utf8 "$p/verify.py" "$V"
(cd "$V/publish" && shasum -a 256 RIFTBOUND.exe)
