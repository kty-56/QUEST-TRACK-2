"""src 폴더의 코드를 로블록스 스튜디오에서 바로 열 수 있는 FightGame.rbxlx 로 묶는다.

실행: python build.py
"""
from pathlib import Path
from xml.etree import ElementTree

HERE = Path(__file__).parent
OUTPUT = HERE / "FightGame.rbxlx"

# (서비스, [(종류, 이름, 소스 파일 또는 하위 목록)])
TREE = [
    ("ReplicatedStorage", [
        ("ModuleScript", "FightShared", "FightShared.luau"),
        ("ModuleScript", "FightPoses", "FightPoses.luau"),
    ]),
    ("ServerScriptService", [
        ("Script", "FightServer", "FightServer.luau"),
    ]),
    ("StarterPlayer", [
        ("StarterPlayerScripts", "StarterPlayerScripts", [
            ("LocalScript", "FightClient", "FightClient.luau"),
        ]),
    ]),
]


def add_item(parent, class_name, name, content=None):
    item = ElementTree.SubElement(parent, "Item", {"class": class_name, "referent": f"RBX{add_item.count}"})
    add_item.count += 1
    properties = ElementTree.SubElement(item, "Properties")
    ElementTree.SubElement(properties, "string", {"name": "Name"}).text = name

    if isinstance(content, str):
        source = (HERE / "src" / content).read_text(encoding="utf-8")
        ElementTree.SubElement(properties, "ProtectedString", {"name": "Source"}).text = source
    elif content:
        for child in content:
            add_item(item, *child)


add_item.count = 1


def build():
    root = ElementTree.Element("roblox", {"version": "4"})
    for service, children in TREE:
        add_item(root, service, service, children)
    ElementTree.ElementTree(root).write(OUTPUT, encoding="utf-8")
    print(f"만들었어요: {OUTPUT.name} ({OUTPUT.stat().st_size:,} bytes)")


if __name__ == "__main__":
    build()
