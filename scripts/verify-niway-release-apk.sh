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

"$aapt" dump badging "$apk" | tee artifacts/apk-badging.txt
grep -Fq "package: name='com.myfin.app'" artifacts/apk-badging.txt
grep -Fq "application-label:'NIWAY'" artifacts/apk-badging.txt

"$apksigner" verify --verbose --print-certs "$apk" 2>&1 | tee artifacts/apk-signature-verification.txt
grep -q '^Verifies$' artifacts/apk-signature-verification.txt
grep -Eq 'V[0-9]+ Signer: certificate SHA-256 digest:' artifacts/apk-signature-verification.txt

# Compare the APK signer certificate to the certificate extracted from the
# configured production keystore. This is stronger than checking that the
# APK is merely signed by some certificate.
expected_cert="$(awk -F': ' '/SHA256:/ {gsub(/:/, "", $NF); print tolower($NF); exit}' "$metadata")"
actual_cert="$(awk -F': ' '/Signer: certificate SHA-256 digest:/ {print tolower($NF); exit}' artifacts/apk-signature-verification.txt)"
test -n "$expected_cert"
test -n "$actual_cert"
test "$expected_cert" = "$actual_cert"

{
  echo "APK_CERTIFICATE_MATCH=PASS"
  echo "EXPECTED_CERTIFICATE_SHA256=$expected_cert"
  echo "APK_SIGNER_CERTIFICATE_SHA256=$actual_cert"
} | tee artifacts/apk-certificate-match.txt

sha256sum "$apk" | tee artifacts/apk-sha256.txt
echo "APK_PACKAGE_ID=com.myfin.app" | tee artifacts/apk-package-identity.txt
echo "APK_DISPLAY_NAME=NIWAY" | tee -a artifacts/apk-package-identity.txt
echo "APK_SIGNATURE_VERIFICATION=PASS" | tee -a artifacts/apk-signature-verification.txt
