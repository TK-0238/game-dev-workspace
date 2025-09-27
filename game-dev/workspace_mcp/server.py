"""MCP server exposing helper tools for the Codex game workspace."""

from __future__ import annotations

import json
import re
import shutil
from datetime import datetime
from pathlib import Path
from typing import Any

from fastmcp import FastMCP
from fastmcp.server.context import Context

SERVER_NAME = "Codex Game Workspace"
SERVER_INSTRUCTIONS = (
    "Utility tools for managing Godot starter projects, assets, and metadata."
)

WORKSPACE_ROOT = Path(__file__).resolve().parents[1]
PROJECTS_ROOT = WORKSPACE_ROOT / "projects"
GODOT_TEMPLATE_ROOT = WORKSPACE_ROOT / "godot" / "CodexStarter"
METADATA_FILE = WORKSPACE_ROOT / "workspace.json"

server = FastMCP(name=SERVER_NAME, instructions=SERVER_INSTRUCTIONS)


def _ensure_dirs() -> None:
    PROJECTS_ROOT.mkdir(parents=True, exist_ok=True)
    GODOT_TEMPLATE_ROOT.mkdir(parents=True, exist_ok=True)


def _load_metadata() -> dict[str, Any]:
    if METADATA_FILE.exists():
        try:
            return json.loads(METADATA_FILE.read_text())
        except json.JSONDecodeError:
            pass
    return {"created": datetime.utcnow().isoformat() + "Z"}


def _save_metadata(payload: dict[str, Any]) -> None:
    METADATA_FILE.write_text(json.dumps(payload, indent=2))


def _slugify(name: str) -> str:
    slug = re.sub(r"[^0-9a-zA-Z_-]+", "-", name).strip("-")
    return slug or "project"


@server.tool(description="List registered Godot projects under the shared workspace.")
def list_godot_projects(context: Context | None = None) -> dict[str, Any]:
    _ensure_dirs()
    projects: list[dict[str, str]] = []
    for path in sorted(PROJECTS_ROOT.iterdir()):
        if not path.is_dir():
            continue
        project_file = path / "project.godot"
        projects.append(
            {
                "name": path.name,
                "path": str(path),
                "godot_ready": str(project_file)
                if project_file.exists()
                else "",
            }
        )
    return {"projects": projects, "workspace": str(PROJECTS_ROOT)}


@server.tool(description="Clone the Codex Godot starter into a new project directory.")
def create_godot_project(name: str, context: Context | None = None) -> dict[str, str]:
    _ensure_dirs()
    if not (GODOT_TEMPLATE_ROOT / "project.godot").exists():
        raise FileNotFoundError(
            "Starter template missing. Launch Godot once to finish setup."
        )

    slug = _slugify(name)
    target = PROJECTS_ROOT / slug
    if target.exists():
        raise FileExistsError(f"Project '{slug}' already exists.")

    shutil.copytree(GODOT_TEMPLATE_ROOT, target)

    metadata = _load_metadata()
    history = metadata.setdefault("projects", [])
    history.append({"name": name, "slug": slug, "created": datetime.utcnow().isoformat() + "Z"})
    _save_metadata(metadata)

    return {"name": name, "slug": slug, "path": str(target)}


@server.tool(description="Return key workspace paths for quick reference.")
def describe_workspace(context: Context | None = None) -> dict[str, str]:
    _ensure_dirs()
    return {
        "workspace_root": str(WORKSPACE_ROOT),
        "projects_root": str(PROJECTS_ROOT),
        "template_root": str(GODOT_TEMPLATE_ROOT),
        "assets_root": str(WORKSPACE_ROOT / "assets"),
        "audio_root": str(WORKSPACE_ROOT / "audio"),
    }


if __name__ == "__main__":
    server.run()
