import type { VercelRequest, VercelResponse } from '@vercel/node';

const WORKFLOW_YML = `name: Build JAR
on:
  push:
    branches: ['build/**']
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: '21'
      - name: Grant execute permission
        run: chmod +x gradlew || true
      - name: Build with Gradle
        run: |
          if [ -f gradlew ]; then ./gradlew build --no-daemon; else gradle build --no-daemon; fi
      - name: Upload artifact
        uses: actions/upload-artifact@v4
        with:
          name: jar-output
          path: build/libs/*.jar
          if-no-files-found: error
`;

function getJavaVersion(mcVersion: string): number {
  if (mcVersion.startsWith('26.')) return 25;
  return 21;
}

function spigotGradle(ver: string) {
  return `plugins { id 'java' }
group = 'com.wqr.generated'
version = '1.0.0'
repositories {
  mavenCentral()
  maven { url 'https://hub.spigotmc.org/nexus/content/repositories/snapshots/' }
  maven { url 'https://repo.papermc.io/repository/maven-public/' }
}
dependencies {
  compileOnly 'org.spigotmc:spigot-api:${ver}-R0.1-SNAPSHOT'
}
java { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
tasks.withType(JavaCompile) { options.encoding = 'UTF-8' }
`;
}

function fabricBuildGradle(ver: string) {
  const javaVer = getJavaVersion(ver);
  if (ver.startsWith('26.')) {
    return `plugins { id 'net.fabricmc.fabric-loom' version '1.18-SNAPSHOT' }
group = 'com.wqr.generated'
version = '1.0.0'
repositories { mavenCentral() }
dependencies {
  minecraft 'com.mojang:minecraft:${ver}'
  implementation 'net.fabricmc:fabric-loader:0.16.14'
  implementation 'net.fabricmc.fabric-api:fabric-api:0.135.0+${ver}'
}
java {
  sourceCompatibility = JavaVersion.VERSION_${javaVer}
  targetCompatibility = JavaVersion.VERSION_${javaVer}
}
`;
  }
  return `plugins { id 'fabric-loom' version '1.10-SNAPSHOT' }
group = 'com.wqr.generated'
version = '1.0.0'
repositories { mavenCentral() }
dependencies {
  minecraft 'com.mojang:minecraft:${ver}'
  mappings 'net.fabricmc:yarn:${ver}+build.1:v2'
  modImplementation 'net.fabricmc:fabric-loader:0.16.14'
  modImplementation 'net.fabricmc.fabric-api:fabric-api:0.127.1+${ver}'
}
java {
  sourceCompatibility = JavaVersion.VERSION_${javaVer}
  targetCompatibility = JavaVersion.VERSION_${javaVer}
}
`;
}

function fabricGradleProperties(ver: string) {
  return `org.gradle.jvmargs=-Xmx2G
org.gradle.parallel=true
minecraft_version=${ver}
loader_version=0.16.14
loom_version=1.10-SNAPSHOT
fabric_version=0.127.1+${ver}
`;
}

function fabricSettingsGradle() {
  return `pluginManagement {
  repositories {
    maven { name = 'Fabric'; url = 'https://maven.fabricmc.net/' }
    mavenCentral()
    gradlePluginPortal()
  }
}
rootProject.name = 'wqr-mod'
`;
}

function fabricModJson(fileName: string, ver: string, isClient: boolean) {
  const modId = fileName.replace('.java', '').toLowerCase();
  return JSON.stringify({
    schemaVersion: 1,
    id: modId,
    version: '1.0.0',
    name: modId,
    environment: isClient ? 'client' : '*',
    entrypoints: { main: [`com.wqr.generated.${fileName.replace('.java', '')}`] },
    depends: { fabricloader: '>=0.15.0', minecraft: `~${ver}` },
  }, null, 2);
}

function pickGradle(type: string, ver: string) {
  if (type === 'Spigot Plugin') return spigotGradle(ver);
  return fabricBuildGradle(ver);
}

async function gh(path: string, method: string, body: any, token: string) {
  return fetch('https://api.github.com' + path, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
}

async function ensureMainBranch(owner: string, repo: string, ghToken: string): Promise<string> {
  // 1) جرّب قراءة refs/heads/main
  const refRes = await gh(`/repos/${owner}/${repo}/git/ref/heads/main`, 'GET', null, ghToken);
  if (refRes.ok) {
    const j = await refRes.json();
    return (j as any).object.sha;
  }

  // 2) إذا المستودع فارغ أو main غير موجود — ننشئ commit أول عبر Contents API
  const initRes = await gh(`/repos/${owner}/${repo}/contents/README.md`, 'PUT', {
    message: 'Initial commit',
    content: Buffer.from('# WQR Builds\nAuto-generated build repository.\n').toString('base64'),
  }, ghToken);

  if (!initRes.ok) {
    const errText = await initRes.text();
    throw new Error('Cannot initialize empty repo: ' + errText);
  }

  // 3) بعد الإنشاء، main موجود — نقرأ SHA
  const retryRes = await gh(`/repos/${owner}/${repo}/git/ref/heads/main`, 'GET', null, ghToken);
  if (!retryRes.ok) {
    throw new Error('Cannot read main after init: ' + await retryRes.text());
  }
  const j = await retryRes.json();
  return (j as any).object.sha;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const expected = process.env.APP_PASSWORD;
  const token = req.headers['x-wqr-token'];
  const expectedToken = expected ? Buffer.from(expected).toString('base64') : '';
  if (!expected || token !== expectedToken) return res.status(401).json({ error: 'Unauthorized' });

  const { fileName, code, detectedType, version } = req.body || {};
  if (!fileName || !code) return res.status(400).json({ error: 'fileName and code required' });

  const ghToken = process.env.GH_TOKEN;
  const owner = process.env.GH_OWNER;
  const repo = process.env.GH_REPO;
  if (!ghToken || !owner || !repo) return res.status(500).json({ error: 'GitHub env not configured' });

  const mcVersion = version || '1.21.1';
  const buildId = Date.now().toString(36);
  const branch = `build/${buildId}`;
  const gradle = pickGradle(detectedType, mcVersion);

  try {
    const sha = await ensureMainBranch(owner, repo, ghToken);

    const brRes = await gh(`/repos/${owner}/${repo}/git/refs`, 'POST', {
      ref: `refs/heads/${branch}`,
      sha,
    }, ghToken);
    if (!brRes.ok) {
      const errText = await brRes.text();
      throw new Error('Branch create failed: ' + errText);
    }

    const files: Record<string, string> = {
      'build.gradle': gradle,
      [`src/main/java/${fileName}`]: code,
      '.github/workflows/build.yml': WORKFLOW_YML,
      'version.txt': `Minecraft ${mcVersion}`,
    };

    if (detectedType === 'Spigot Plugin') {
      const pluginName = fileName.replace('.java', '');
      files['src/main/resources/plugin.yml'] = `name: ${pluginName}
version: 1.0.0
main: com.wqr.generated.${pluginName}
api-version: '${mcVersion}'
`;
    }

    if (detectedType === 'Fabric Mod' || detectedType === 'Fabric Hack Client') {
      const isClient = detectedType === 'Fabric Hack Client';
      files['settings.gradle'] = fabricSettingsGradle();
      files['gradle.properties'] = fabricGradleProperties(mcVersion);
      files['src/main/resources/fabric.mod.json'] = fabricModJson(fileName, mcVersion, isClient);
    }

    for (const [path, content] of Object.entries(files)) {
      const put = await gh(`/repos/${owner}/${repo}/contents/${encodeURIComponent(path)}`, 'PUT', {
        message: `Add ${path}`,
        content: Buffer.from(content).toString('base64'),
        branch,
      }, ghToken);
      if (!put.ok) {
        const errText = await put.text();
        throw new Error(`Put ${path} failed: ` + errText);
      }
    }

    res.status(200).json({
      success: true,
      branch,
      actionsUrl: `https://github.com/${owner}/${repo}/actions?query=branch%3A${branch}`,
      version: mcVersion,
    });
  } catch (e: any) {
    res.status(500).json({ error: e.message || 'Build request failed' });
  }
}
