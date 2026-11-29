import os
import sys
import json
import webbrowser
import subprocess
import threading
import time
from typing import Optional, List, Dict, Any
from pathlib import Path

from fastapi import FastAPI, Request, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.responses import HTMLResponse, JSONResponse, FileResponse
from pydantic import BaseModel
import uvicorn

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"
CONFIG_DIR = BASE_DIR / "config"
CONFIG_FILE = CONFIG_DIR / "default_schema.json"
USER_CONFIG_FILE = CONFIG_DIR / "user_schema.json"
SAMPLE_FILE = BASE_DIR / "sample_cdr.log"

app = FastAPI(title="CDR SMS Inspector & Studio", version="1.0.0")

class SaveRequest(BaseModel):
    content: str
    file_path: Optional[str] = None

class UploadRequest(BaseModel):
    filename: str
    content: str

class SchemaRequest(BaseModel):
    schema_data: Dict[str, Any]

def load_active_schema() -> Dict[str, Any]:
    target = USER_CONFIG_FILE if USER_CONFIG_FILE.exists() else CONFIG_FILE
    if target.exists():
        with open(target, "r", encoding="utf-8") as f:
            return json.load(f)
    return {"delimiter": "|", "fields": []}

@app.get("/api/config")
def get_config():
    schema = load_active_schema()
    return JSONResponse(schema)

@app.post("/api/config")
def save_config(req: SchemaRequest):
    try:
        with open(USER_CONFIG_FILE, "w", encoding="utf-8") as f:
            json.dump(req.schema_data, f, indent=2, ensure_ascii=False)
        return {"status": "ok", "message": "Конфигурация успешно сохранена"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/config/reset")
def reset_config():
    if USER_CONFIG_FILE.exists():
        USER_CONFIG_FILE.unlink()
    return JSONResponse(load_active_schema())

@app.get("/api/sample")
def get_sample():
    if SAMPLE_FILE.exists():
        with open(SAMPLE_FILE, "r", encoding="utf-8") as f:
            return {"content": f.read()}
    return {"content": ""}

@app.post("/api/save_file")
def save_file(req: SaveRequest):
    target = req.file_path if req.file_path else str(BASE_DIR / "exported_cdr.log")
    try:
        with open(target, "w", encoding="utf-8") as f:
            f.write(req.content)
        return {"status": "ok", "path": target, "bytes": len(req.content)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/upload")
async def upload_file(req: UploadRequest):
    try:
        return {"filename": req.filename, "size": len(req.content), "content": req.content}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/")
def read_root():
    index_path = STATIC_DIR / "index.html"
    if index_path.exists():
        return FileResponse(index_path)
    return HTMLResponse("<h1>CDR IDE загружается...</h1>")

# Mount static assets
if STATIC_DIR.exists():
    app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")

def launch_app_window(port: int):
    url = f"http://127.0.0.1:{port}"
    time.sleep(1.0)
    
    # Try Edge in App mode for native window feel
    edge_paths = [
        os.path.expandvars(r"%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"),
        os.path.expandvars(r"%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"),
        os.path.expandvars(r"%LocalAppData%\Microsoft\Edge\Application\msedge.exe")
    ]
    for p in edge_paths:
        if os.path.exists(p):
            try:
                subprocess.Popen([p, f"--app={url}", "--window-size=1440,900"])
                return
            except Exception:
                pass
    
    # Fallback to default browser
    webbrowser.open(url)

if __name__ == "__main__":
    port = 8765
    open_browser = True
    if "--no-browser" in sys.argv:
        open_browser = False
    
    if open_browser:
        threading.Thread(target=launch_app_window, args=(port,), daemon=True).start()

    print(f"\n==========================================")
    print(f"  CDR SMS Inspector & Studio запущен!")
    print(f"  Адрес: http://127.0.0.1:{port}")
    print(f"==========================================\n")
    uvicorn.run(app, host="127.0.0.1", port=port, log_level="warning")
