"""python -m rbac — 启动 RBAC API 服务（默认 http://127.0.0.1:8000）。

用法（在 src/ 目录下）：
    python -m rbac
"""
import os

if __name__ == "__main__":
    import sys

    # 保证 `src/` 在 sys.path（从其它目录调用本包时也能解析 rbac.*）
    here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    if here not in sys.path:
        sys.path.insert(0, here)

    from rbac.bootstrap import create_all, seed
    import uvicorn

    create_all()
    seed()
    uvicorn.run("rbac.app:app", host="127.0.0.1", port=int(os.environ.get("RBAC_PORT", "8000")), reload=False)
