"""Create a source ZIP without dependencies, generated output or local secrets."""
from pathlib import Path
import subprocess
import zipfile

root = Path(__file__).resolve().parents[1]
paths = subprocess.check_output(
    ['git', 'ls-files', '--cached', '--others', '--exclude-standard', '-z'],
    cwd=root,
).decode().split('\0')
output = root / 'artifacts' / 'Dung-Life-OS-upgraded-source.zip'
output.parent.mkdir(exist_ok=True)
count = 0
with zipfile.ZipFile(output, 'w', zipfile.ZIP_DEFLATED) as archive:
    for relative in sorted(set(filter(None, paths))):
        path = root / relative
        if not path.is_file() or relative.startswith('artifacts/'):
            continue
        if path.name.startswith('.env') and path.name != '.env.example':
            continue
        archive.write(path, 'Dung-Life-OS/' + relative)
        count += 1
print(f'{output} ({count} source files)')
