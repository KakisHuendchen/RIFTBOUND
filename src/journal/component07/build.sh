#!/bin/sh
# From a fresh repository root, use absolute paths to local, verified inputs.
set -eu
: "${HP_SOURCE:?HunterPie source ZIP}" "${HP_RELEASE:?HunterPie release ZIP}"
: "${PACKAGES:?local NuGet feed}" "${STAGE:?fresh build directory}" "${OUTPUT:?release directory}"
mkdir -p "$STAGE/home" "$OUTPUT"
export DOTNET_CLI_HOME="$STAGE/home" DOTNET_CLI_TELEMETRY_OPTOUT=1
export DOTNET_GENERATE_ASPNET_CERTIFICATE=false DOTNET_NOLOGO=1
j=src/journal
c=$j/component07
hp="$STAGE/source/HunterPie-1fa919b7706624dc1a956e9e6e113183b001ce1f"
python3 -IB "$c/integrate.py" "$HP_SOURCE" "$STAGE/source"
dotnet build "$hp/HunterPie.UI/HunterPie.UI.csproj" -c Release -p:EnableWindowsTargeting=true \
    -p:UseSharedCompilation=false -p:NuGetAudit=false --source "$PACKAGES" \
    -p:DebugType=None -p:DebugSymbols=false "-p:PathMap=$hp=/src/HunterPie" \
    --disable-build-servers -v:q
python3 -IB "$j/bridge/replay.py" "$STAGE/replay" "$j/bridge/skills.txt" "$hp"
node "$c/verify-client.cjs" "$STAGE"
python3 -IB "$c/package.py" "$hp" "$HP_RELEASE" "$OUTPUT/RIFTBOUND-07-HunterPie-win-x64.zip" --relay "${RB_RELAY:-}"
