"""在本目录运行 python 导出单文件.py，生成可离线打开的单文件观众场刊。"""
import base64
import json
import mimetypes
import re
from pathlib import Path

root = Path(__file__).resolve().parent
html = (root / "index.html").read_text("utf-8")
css = (root / "style.css").read_text("utf-8")
html = html.replace('<link rel="stylesheet" href="style.css">', "<style>\n" + css + "\n</style>")

def embed_asset(match):
    path = root / match[1]
    mime = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
    data = base64.b64encode(path.read_bytes()).decode("ascii")
    return json.dumps(f"data:{mime};base64,{data}")

# 离线版不联网：先摘掉 SDK、配置、投稿与统计脚本
for tag in ("https://cdn.jsdelivr.net/npm/@tencent-ai/workbuddy-cloud-sdk@dev/lib/index.global.js",
            "cloud.config.js", "cloud.js", "visit.js"):
    html = html.replace(f'<script src="{tag}"></script>', "").replace(f'<script src="{tag}"></script>\n', "")

for name in ("guide-data.js", "guide.js"):
    script = (root / name).read_text("utf-8")
    if name == "guide-data.js":
        script = re.sub(r'["\'](assets/[^"\']+)["\']', embed_asset, script)
    script = script.replace("</script", "<\\/script")
    html = html.replace(f'<script src="{name}"></script>', "<script>\n" + script + "\n</script>")

out = root / "观众场刊-离线版.html"
out.write_text(html, encoding="utf-8")
print(out)
