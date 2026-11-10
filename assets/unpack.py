"""Unzip the bundled Kenney packs: assets/kenney/<pack>.zip -> assets/kenney/<pack>/ (skips packs already unpacked).
The unzipped folders are git-ignored; the manifests in templates/vox/ read from them. setup_project.mjs runs this."""
import glob, os, zipfile
here = os.path.join(os.path.dirname(os.path.abspath(__file__)), "kenney")
for z in sorted(glob.glob(os.path.join(here, "*.zip"))):
    d = z[:-4]
    if os.path.isdir(d):
        continue
    zipfile.ZipFile(z).extractall(d)
    print("unpacked", "assets/kenney/" + os.path.basename(d))  # relpath() fails when cwd is on another drive
