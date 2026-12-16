#!/usr/bin/env bash
set -euo pipefail
gradle_wrapper="${MYFIN_GRADLE_WRAPPER:-android/gradlew}"
init_script="${MYFIN_MAVEN_INIT_SCRIPT:-/tmp/myfin-maven-mirror.init.gradle}"
evidence_dir="${MYFIN_GRADLE_EVIDENCE_DIR:-evidence}"
test -x "$gradle_wrapper"
mkdir -p "$evidence_dir"
cat > "$init_script" <<'GRADLE'
def myfinMirrorUrl = 'https://maven-central.storage-download.googleapis.com/maven2/'
gradle.settingsEvaluated { settings ->
  def pluginRepos = settings.pluginManagement.repositories
  pluginRepos.clear()
  pluginRepos.google()
  pluginRepos.maven { name = 'MyfinGoogleMavenCentralMirror'; url = uri(myfinMirrorUrl) }
  pluginRepos.gradlePluginPortal()
  pluginRepos.mavenCentral()
  def dependencyRepos = settings.dependencyResolutionManagement.repositories
  dependencyRepos.clear()
  dependencyRepos.google()
  dependencyRepos.maven { name = 'MyfinGoogleMavenCentralMirror'; url = uri(myfinMirrorUrl) }
  dependencyRepos.mavenCentral()
  def mode = settings.dependencyResolutionManagement.repositoriesMode.get()
  gradle.ext.myfinAllowProjectRepositories = mode != org.gradle.api.initialization.resolve.RepositoriesMode.FAIL_ON_PROJECT_REPOS
}
gradle.beforeProject { project ->
  if (gradle.ext.myfinAllowProjectRepositories && !project.repositories.find { it.name == 'MyfinGoogleMavenCentralMirror' }) {
    project.repositories.maven { name = 'MyfinGoogleMavenCentralMirror'; url = uri(myfinMirrorUrl) }
  }
}
GRADLE
grep -q 'maven-central.storage-download.googleapis.com/maven2/' "$init_script"
delays=(15 30 60)
for attempt in 1 2 3 4; do
  log="$evidence_dir/gradle-build-attempt-$attempt.log"
  echo "===== MYFIN GRADLE BUILD ATTEMPT $attempt/4 ====="
  if "$gradle_wrapper" --init-script "$init_script" --no-daemon "$@" 2>&1 | tee "$log"; then echo "PASS: Gradle build completed (attempt $attempt/4)."; exit 0; else status=$?; fi
  if ! grep -Eqi 'HTTP[ /]429|status code[: ]+429|Too Many Requests' "$log"; then echo "Non-throttling Gradle failure; refusing blind retry."; exit "$status"; fi
  if [ "$attempt" -eq 4 ]; then echo "Maven HTTP 429 persisted after four bounded attempts."; exit "$status"; fi
  delay="${delays[$((attempt-1))]}"
  echo "Maven HTTP 429; retrying after ${delay}s."
  sleep "$delay"
done
