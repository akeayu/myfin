#!/usr/bin/env bash
set -euo pipefail

apk="${1:?Usage: verify-niway-release-apk.sh APK APKSIGNER AAPT [KEYSTORE_METADATA]}"
apksigner="${2:?Missing apksigner path}"
aapt="${3:?Missing aapt path}"
metadata="${4:-artifacts/signing-certificate-public-metadata.txt}"

test -s "$apk"
test -x "$apksigner"
test -x "$aapt"
test -s "$metadata"
mkdir -p artifacts

"$aapt" dump badging "$apk" | tee artifacts/apk-badging.txt | grep -F "package: name='com.myfin.app'"
"$apksigner" verify --verbose --print-certs "$apk" 2>&1 | tee artifacts/apk-signature-verification.txt
grep -q '^Verifies$' artifacts/apk-signature-verification.txt
grep -Eq 'V[0-9]+ Signer: certificate SHA-256 digest:' artifacts/apk-signature-verification.txt

expected_cert="$(awk -F': ' '/SHA256:/ {gsub(/:/, "", $NF); print tolower($NF); exit}' "$metadata")"
actual_cert="$(awk -F': ' '/Signer: certificate SHA-256 digest:/ {print tolower($NF); exit}' artifacts/apk-signature-verification.txt)"
test -n "$expected_cert"
test -n "$actual_cert"
test "$expected_cert" = "$actual_cert"

echo "APK_CERTIFICATE_MATCH=PASS" | tee artifacts/apk-certificate-match.txt
sha256sum "$apk" | tee artifacts/apk-sha256.txt
echo "APK_PACKAGE_ID=com.myfin.app"
echo "APK_SIGNATURE_VERIFICATION=PASS" | tee -a artifacts/apk-signature-verification.txt
