#!/usr/bin/env bash
set -euo pipefail

# Reuse the proven Google-hosted Maven Central mirror and retry only transient
# Maven Central throttling. Non-429 Gradle failures fail immediately.
gradle_wrapper="${MYFIN_GRADLE_WRAPPER:-android/gradlew}"
init_script="${MYFIN_MAVEN_INIT_SCRIPT:-/tmp/myfin-maven-mirror.init.gradle}"
evidence_dir="${MYFIN_GRADLE_EVIDENCE_DIR:-evidence}"

test -x "$gradle_wrapper"
mkdir -p "$evidence_dir"

cat > "$init_script" <<'GRADLE'
gradle.settingsEvaluated { settings ->
  def mirrorUrl = 'https://maven-central.storage-download.googleapis.com/maven2/'
  def pluginRepos = settings.pluginManagement.repositories
  pluginRepos.clear()
  pluginRepos.google()
  pluginRepos.maven { name = 'GoogleMavenCentralMirror'; url = uri(mirrorUrl) }
  pluginRepos.gradlePluginPortal()
  pluginRepos.mavenCentral()
  def dependencyRepos = settings.dependencyResolutionManagement.repositories
  dependencyRepos.clear()
  dependencyRepos.google()
  dependencyRepos.maven { name = 'GoogleMavenCentralMirror'; url = uri(mirrorUrl) }
  dependencyRepos.mavenCentral()
}
GRADLE

grep -q 'maven-central.storage-download.googleapis.com/maven2/' "$init_script"
delays=(15 30 60)

for attempt in 1 2 3 4; do
  log="$evidence_dir/gradle-build-attempt-${attempt}.log"
  echo "===== MYFIN GRADLE BUILD ATTEMPT ${attempt}/4 ====="
  if "$gradle_wrapper" --init-script "$init_script" --no-daemon "$@" 2>&1 | tee "$log"; then
    echo "PASS: Gradle build completed (attempt ${attempt}/4)."
    exit 0
  else
    status=$?
  fi

  if ! grep -Eqi 'HTTP[ /]429|status code[: ]+429|Too Many Requests' "$log"; then
    echo "Non-throttling Gradle failure; refusing blind retry."
    exit "$status"
  fi

  if [ "$attempt" -eq 4 ]; then
    echo "Maven Central remained rate-limited after four bounded attempts."
    exit "$status"
  fi

  delay="${delays[$((attempt-1))]}"
  echo "Maven Central HTTP 429; retrying after ${delay}s."
  sleep "$delay"
done
