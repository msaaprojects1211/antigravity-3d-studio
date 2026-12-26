from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import ColabNode, get_db
from app.services.hardware_monitor import get_local_hardware_snapshot

router = APIRouter(prefix="/api/hardware", tags=["hardware"])


@router.get("/local")
def get_local_metrics():
    return get_local_hardware_snapshot()


@router.get("/overview")
def get_hybrid_hardware_overview(db: Session = Depends(get_db)):
    local = get_local_hardware_snapshot()
    nodes = db.query(ColabNode).order_by(ColabNode.created_at.desc()).all()
    active_node = next((n for n in nodes if n.status in {"online", "busy"}), nodes[0] if nodes else None)
    return {
        "local": local,
        "colab": {
            "connected": bool(active_node and active_node.status in {"online", "busy"}),
            "id": active_node.id if active_node else None,
            "name": active_node.name if active_node else "Colab T4 Worker (Standby)",
            "tunnel_url": active_node.tunnel_url if active_node else "",
            "gpu_name": active_node.gpu_name if active_node else "NVIDIA Tesla T4 (15 GB)",
            "vram_total_mb": active_node.vram_total_mb if active_node else 15360,
            "vram_used_mb": active_node.vram_used_mb if active_node else 0,
            "gpu_util_pct": active_node.gpu_util_pct if active_node else 0.0,
            "ram_total_gb": active_node.ram_total_gb if active_node else 12.7,
            "ram_used_gb": active_node.ram_used_gb if active_node else 0.0,
            "blender_version": active_node.blender_version if active_node else "4.2.3 LTS",
            "status": active_node.status if active_node else "offline",
            "last_heartbeat": active_node.last_heartbeat.isoformat() if active_node and active_node.last_heartbeat else None,
        },
    }
