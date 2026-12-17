import ast
from pathlib import Path

DOMAIN_DIR = Path(__file__).parent
FORBIDDEN_MODULES = {
    "fastapi", "scrapy", "google", "psycopg", "psycopg2",
    "api", "scheduler", "services", "infra",
}  # fmt: skip


def listImportedModules(path: Path) -> set[str]:
    """
    ファイルがimportしているモジュールの先頭名を集める
    @param path: 調べるPythonファイル
    @return: モジュール名の集合
    """

    tree = ast.parse(path.read_text(encoding="utf-8"))
    modules: set[str] = set()
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            modules.update(alias.name.split(".")[0] for alias in node.names)
        if isinstance(node, ast.ImportFrom) and node.module:
            modules.add(node.module.split(".")[0])
    return modules


def domain_does_not_import_other_layers_success_test():
    sources = [p for p in DOMAIN_DIR.glob("*.py") if not p.name.endswith("_test.py")]

    violations = {p.name: listImportedModules(p) & FORBIDDEN_MODULES for p in sources}

    assert {name: m for name, m in violations.items() if m} == {}


def listImportedModules_error_test(tmp_path):
    bad = tmp_path / "bad.py"
    bad.write_text("import fastapi\nfrom infra.db import getArticle\n")

    assert listImportedModules(bad) & FORBIDDEN_MODULES == {"fastapi", "infra"}
