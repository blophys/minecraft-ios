import os
import shutil
import subprocess
import sys
import zipfile

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
BUILD = os.path.join(ROOT, 'build')
OUT_TMP = os.path.join(BUILD, 'tmp')
SDK = os.path.join(os.environ['LOCALAPPDATA'], 'Android', 'Sdk')
BT = os.path.join(SDK, 'build-tools', '36.1.0')
ANDROID_JAR = os.path.join(SDK, 'platforms', 'android-36', 'android.jar')

AAPT2 = os.path.join(BT, 'aapt2.exe')
D8 = os.path.join(BT, 'd8.bat')
ZIPALIGN = os.path.join(BT, 'zipalign.exe')
APKSIGNER = os.path.join(BT, 'apksigner.bat')

KEYSTORE = os.path.join(BUILD, 'debug.keystore')
APK_OUT = os.path.join(BUILD, 'Minecraft.apk')
DESKTOP_APK = os.path.join(os.environ['USERPROFILE'], 'Desktop', 'Minecraft.apk')


def run(cmd, cwd=None):
    print('>', ' '.join(cmd))
    res = subprocess.run(cmd, cwd=cwd, text=True, errors='replace', capture_output=True)
    if res.stdout:
        print(res.stdout.strip())
    if res.stderr:
        print(res.stderr.strip(), file=sys.stderr)
    if res.returncode != 0:
        raise RuntimeError(f'Command failed ({res.returncode}): {" ".join(cmd)}')


def main():
    if os.path.exists(OUT_TMP):
        shutil.rmtree(OUT_TMP)
    os.makedirs(OUT_TMP, exist_ok=True)
    classes_dir = os.path.join('build', 'tmp', 'classes')
    dex_dir = os.path.join('build', 'tmp', 'dex')
    gen_dir = os.path.join('build', 'tmp', 'gen')
    os.makedirs(os.path.join(ROOT, classes_dir), exist_ok=True)
    os.makedirs(os.path.join(ROOT, dex_dir), exist_ok=True)
    os.makedirs(os.path.join(ROOT, gen_dir), exist_ok=True)

    # 1. Generate icons
    run([sys.executable, os.path.join('build', 'gen_icon.py')], cwd=ROOT)

    # 2. Keystore
    keystore_rel = os.path.join('build', 'debug.keystore')
    if not os.path.exists(KEYSTORE):
        run([
            'keytool', '-genkeypair',
            '-keystore', keystore_rel,
            '-alias', 'androiddebugkey',
            '-storepass', 'android',
            '-keypass', 'android',
            '-keyalg', 'RSA',
            '-keysize', '2048',
            '-validity', '10000',
            '-dname', 'CN=Android Debug,O=Android,C=US',
        ], cwd=ROOT)

    # 3. Compile resources
    res_zip = os.path.join('build', 'tmp', 'res.zip')
    run([AAPT2, 'compile', '--dir', 'res', '-o', res_zip], cwd=ROOT)

    # 4. Link resources + manifest + assets
    base_apk = os.path.join('build', 'tmp', 'base.apk')
    run([
        AAPT2, 'link',
        '-o', base_apk,
        '-I', ANDROID_JAR,
        '--manifest', 'AndroidManifest.xml',
        '-A', 'assets',
        '--java', gen_dir,
        '--min-sdk-version', '24',
        '--target-sdk-version', '35',
        '--version-code', '1',
        '--version-name', '1.0',
        '--auto-add-overlay',
        res_zip,
    ], cwd=ROOT)

    # 5. Compile Java
    java_files = []
    for base_dir in ('src', gen_dir):
        for r, _, fs in os.walk(os.path.join(ROOT, base_dir)):
            for f in fs:
                if f.endswith('.java'):
                    java_files.append(os.path.relpath(os.path.join(r, f), ROOT))

    run([
        'javac',
        '-source', '8', '-target', '8',
        '-Xlint:-options',
        '-encoding', 'UTF-8',
        '-cp', ANDROID_JAR,
        '-d', classes_dir,
        *java_files,
    ], cwd=ROOT)

    # 6. d8 -> classes.dex
    class_files = []
    for r, _, fs in os.walk(os.path.join(ROOT, classes_dir)):
        for f in fs:
            if f.endswith('.class'):
                class_files.append(os.path.relpath(os.path.join(r, f), ROOT))

    run([
        D8,
        '--release',
        '--min-api', '24',
        '--lib', ANDROID_JAR,
        '--output', dex_dir,
        *class_files,
    ], cwd=ROOT)

    # 7. Append classes.dex to base.apk without touching resources.arsc
    base_apk_abs = os.path.join(ROOT, base_apk)
    dex_path = os.path.join(ROOT, dex_dir, 'classes.dex')
    with zipfile.ZipFile(base_apk_abs, 'a', compression=zipfile.ZIP_DEFLATED) as zf:
        zf.write(dex_path, 'classes.dex')

    # 8. Zipalign
    aligned_apk = os.path.join('build', 'tmp', 'aligned.apk')
    run([ZIPALIGN, '-f', '-p', '4', base_apk, aligned_apk], cwd=ROOT)

    # 9. Sign
    apk_rel = os.path.join('build', 'Minecraft.apk')
    run([
        APKSIGNER, 'sign',
        '--ks', keystore_rel,
        '--ks-key-alias', 'androiddebugkey',
        '--ks-pass', 'pass:android',
        '--key-pass', 'pass:android',
        '--out', apk_rel,
        aligned_apk,
    ], cwd=ROOT)

    # 10. Verify
    run([APKSIGNER, 'verify', '--verbose', apk_rel], cwd=ROOT)

    # 11. Copy to Desktop and site/
    shutil.copy2(APK_OUT, DESKTOP_APK)
    site_dir = os.path.join(ROOT, 'site')
    if os.path.isdir(site_dir):
        shutil.copy2(APK_OUT, os.path.join(site_dir, 'Minecraft.apk'))
        play_dir = os.path.join(site_dir, 'play')
        if os.path.exists(play_dir):
            shutil.rmtree(play_dir)
        shutil.copytree(os.path.join(ROOT, 'assets'), play_dir)
    print(f'SUCCESS: {APK_OUT} ({os.path.getsize(APK_OUT)} bytes)')
    print(f'DESKTOP: {DESKTOP_APK}')


if __name__ == '__main__':
    main()
