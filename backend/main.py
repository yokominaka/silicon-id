import json
import math
import re
import sys
from pathlib import Path
from typing import Any, Optional

import joblib
import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, field_validator, model_validator

# Ensure root project folder (containing preprocessing.py) is importable for joblib.load
ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

MODEL_PATH = ROOT_DIR / "models" / "best_rf_pipeline.joblib"
METADATA_PATH = ROOT_DIR / "models" / "best_rf_metadata.json"
TRAIN_CSV_PATH = ROOT_DIR / "splits" / "train.csv"
TEST_CSV_PATH = ROOT_DIR / "splits" / "test.csv"

REQUIRED_FEATURES = [
    "releaseYear",
    "memSize",
    "memBusWidth",
    "gpuClock",
    "memClock",
    "unifiedShader",
    "tmu",
    "rop",
    "pixelShader",
    "vertexShader",
    "igp",
    "bus",
    "memType",
]

NULL_TOKENS = {"", "none", "null", "nan", "n/a", "na", "-", "--", "shared", "system"}

app = FastAPI(
    title="GPU Manufacturer Classifier API",
    description="Postel-compliant FastAPI inference backend for the PSX x Neo-Swiss GPU classifier.",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _clean_val(v):
    if v is None or (isinstance(v, float) and math.isnan(v)) or pd.isna(v):
        return None
    if isinstance(v, (np.floating, float)):
        return None if (math.isnan(v) or math.isinf(v)) else float(v)
    if isinstance(v, (np.integer, int)):
        return int(v)
    return str(v)


def _row_to_preset(row: pd.Series, tag: str, source: str) -> dict:
    specs = {col: _clean_val(row[col]) for col in REQUIRED_FEATURES}
    return {
        "id": f"{source}-{row.name}",
        "productName": str(row["productName"]),
        "actualManufacturer": str(row["manufacturer"]),
        "gpuChip": str(row["gpuChip"]),
        "tag": tag,
        "source": source,
        "specs": specs,
    }


# Load artifacts and reference data once at startup
if not MODEL_PATH.exists():
    raise RuntimeError(f"Model artifact not found at {MODEL_PATH}")

pipeline = joblib.load(MODEL_PATH)
classes = [str(c) for c in pipeline.classes_]

with open(METADATA_PATH, "r", encoding="utf-8") as f:
    model_metadata = json.load(f)

train_df = pd.read_csv(TRAIN_CSV_PATH)
test_df = pd.read_csv(TEST_CSV_PATH)

KNOWN_MEM_TYPES = set(train_df["memType"].dropna().astype(str).unique())
KNOWN_BUSES = set(train_df["bus"].dropna().astype(str).unique())

MEM_TYPE_OPTIONS = sorted(KNOWN_MEM_TYPES | {"GDDR7", "LPDDR4X", "LPDDR5X", "HBM3e"})
BUS_OPTIONS = sorted(KNOWN_BUSES | {"PCIe 5.0 x8"})

# Curated 1996-2025 showcase presets
POST_2023_PRESETS = [
    {
        "id": "post2023-rtx5090",
        "productName": "NVIDIA GeForce RTX 5090",
        "actualManufacturer": "NVIDIA",
        "gpuChip": "GB202",
        "tag": "2025 // UNSEEN GDDR7",
        "source": "post-2023",
        "specs": {
            "releaseYear": 2025,
            "memSize": 32.0,
            "memBusWidth": 512.0,
            "gpuClock": 2017,
            "memClock": 1750.0,
            "unifiedShader": 21760.0,
            "tmu": 680,
            "rop": 176,
            "pixelShader": None,
            "vertexShader": None,
            "igp": "No",
            "bus": "PCIe 5.0 x16",
            "memType": "GDDR7",
        },
    },
    {
        "id": "post2023-rx9070xt",
        "productName": "AMD Radeon RX 9070 XT",
        "actualManufacturer": "AMD",
        "gpuChip": "Navi 48",
        "tag": "2025 // RDNA 4",
        "source": "post-2023",
        "specs": {
            "releaseYear": 2025,
            "memSize": 16.0,
            "memBusWidth": 256.0,
            "gpuClock": 2400,
            "memClock": 2518.0,
            "unifiedShader": 4096.0,
            "tmu": 256,
            "rop": 128,
            "pixelShader": None,
            "vertexShader": None,
            "igp": "No",
            "bus": "PCIe 5.0 x16",
            "memType": "GDDR6",
        },
    },
    {
        "id": "post2023-arcb580",
        "productName": "Intel Arc B580",
        "actualManufacturer": "Intel",
        "gpuChip": "BMG-G21",
        "tag": "2024 // DRIFT TEST",
        "source": "post-2023",
        "specs": {
            "releaseYear": 2024,
            "memSize": 12.0,
            "memBusWidth": 192.0,
            "gpuClock": 2670,
            "memClock": 2375.0,
            "unifiedShader": 2560.0,
            "tmu": 160,
            "rop": 80,
            "pixelShader": None,
            "vertexShader": None,
            "igp": "No",
            "bus": "PCIe 4.0 x8",
            "memType": "GDDR6",
        },
    },
]


def _build_curated_from_test() -> list[dict]:
    picks = [
        ("GeForce RTX 4090", "NVIDIA", "2022 // FLAGSHIP"),
        ("Radeon RX 6750 XT", "AMD", "2022 // RDNA 2"),
        ("Iris Xe MAX Graphics", "Intel", "2020 // LPDDR4X"),
        ("UHD Graphics", "Intel", "2021 // RING BUS IGP"),
        ("M9125 PCIe x16", "Matrox", "2004 // WORKSTATION"),
        ("Playstation Portable GPU 90nm", "Sony", "2004 // CONSOLE DIE"),
        ("Volari Duo V5 Ultra", "XGI", "2003 // TWIN SILICON"),
        ("Voodoo Graphics 4 MB", "3dfx", "1996 // VOODOO SST1"),
    ]
    curated = list(POST_2023_PRESETS)
    for name, vendor, tag in picks:
        match = test_df[
            (test_df["productName"] == name) & (test_df["manufacturer"] == vendor)
        ]
        if not match.empty:
            curated.append(_row_to_preset(match.iloc[0], tag=tag, source="curated-test"))

    ati_match = test_df[test_df["manufacturer"] == "ATI"]
    if not ati_match.empty:
        curated.append(
            _row_to_preset(ati_match.iloc[0], tag="CLASSIC // ATI", source="curated-test")
        )
    return curated


CURATED_PRESETS = _build_curated_from_test()
ALL_TEST_PRESETS = [
    _row_to_preset(
        row,
        tag=f"{int(row['releaseYear']) if pd.notna(row['releaseYear']) else 'PROTO'} // TEST",
        source="test",
    )
    for _, row in test_df.iterrows()
]


# ---------------------------------------------------------------------------
# Postel's Law Input Normalizers ("Be liberal in what you accept")
# ---------------------------------------------------------------------------
def _parse_numeric_general(val: Any) -> Optional[float]:
    if val is None or (isinstance(val, float) and math.isnan(val)):
        return None
    if isinstance(val, (int, float)):
        return float(val)
    s = str(val).strip()
    if s.lower() in NULL_TOKENS:
        return None
    cleaned = s.replace(",", "").replace("_", "")
    m = re.search(r"[-+]?\d*\.?\d+", cleaned)
    if not m:
        raise ValueError(f"Could not extract a numeric value from '{val}'")
    return float(m.group(0))


def _parse_vram_gb(val: Any) -> Optional[float]:
    if val is None or (isinstance(val, float) and math.isnan(val)):
        return None
    if isinstance(val, (int, float)):
        return float(val)
    s = str(val).strip()
    if s.lower() in NULL_TOKENS or "shared" in s.lower():
        return None
    num = _parse_numeric_general(s)
    if num is None:
        return None
    low = s.lower()
    # Dataset convention: 512 MB -> 0.512 GB, 16 MB -> 0.016 GB, 4 KB -> 0.000004 GB
    if "tb" in low:
        return round(num * 1000.0, 6)
    if "mb" in low:
        return round(num / 1000.0, 6)
    if "kb" in low:
        return round(num / 1_000_000.0, 6)
    return num


def _parse_clock_mhz(val: Any) -> Optional[float]:
    if val is None or (isinstance(val, float) and math.isnan(val)):
        return None
    if isinstance(val, (int, float)):
        return float(val)
    s = str(val).strip()
    if s.lower() in NULL_TOKENS:
        return None
    num = _parse_numeric_general(s)
    if num is None:
        return None
    low = s.lower()
    if "ghz" in low:
        return round(num * 1000.0, 3)
    if "khz" in low:
        return round(num / 1000.0, 3)
    return num


def _normalize_igp(val: Any) -> str:
    if val is None:
        return "No"
    if isinstance(val, bool):
        return "Yes" if val else "No"
    s = str(val).strip().lower()
    if s in {"yes", "y", "true", "1", "igp", "integrated", "apu", "shared"}:
        return "Yes"
    return "No"


def _normalize_bus(val: Any) -> str:
    if val is None or str(val).strip() == "":
        return "PCIe 4.0 x16"
    s = re.sub(r"\s+", " ", str(val).strip())
    low = s.lower()
    if low in {"igp", "integrated", "onboard", "soc"}:
        return "IGP"
    if low in {"ring bus", "ringbus", "ring"}:
        return "Ring Bus"
    if low in {"pci"}:
        return "PCI"
    if low in {"pci-x", "pcix"}:
        return "PCI-X"

    # Forgiving PCIe shorthand: "pcie5", "pcie 4 x8", "gen3 x16", "pci-e 5.0 16x"
    pcie_match = re.match(
        r"^(?:pci-?e|gen)\s*(\d+(?:\.\d+)?)(?:\s*(?:x\s*(\d+)|(\d+)\s*x))?$",
        low,
    )
    if pcie_match:
        gen_raw = pcie_match.group(1)
        gen = gen_raw if "." in gen_raw else f"{gen_raw}.0"
        lanes = pcie_match.group(2) or pcie_match.group(3) or "16"
        return f"PCIe {gen} x{lanes}"

    # Forgiving AGP shorthand: "agp8x", "agp 4x", "agp 2"
    agp_match = re.match(r"^agp(?:\s*(pro))?\s*(?:x?\s*(\d+)\s*x?)?$", low)
    if agp_match:
        pro = " Pro" if agp_match.group(1) else ""
        rate = agp_match.group(2) or "8"
        return f"AGP{pro} {rate}x"

    # Preserve exact case match from known vocabulary if insensitive match exists
    for known in BUS_OPTIONS:
        if known.lower() == low:
            return known
    return s


def _normalize_mem_type(val: Any) -> str:
    if val is None or str(val).strip() == "":
        return "GDDR6"
    s = re.sub(r"\s+", " ", str(val).strip())
    low = s.lower().replace("-", "").replace(" ", "")
    alias_map = {
        "shared": "System Shared",
        "systemshared": "System Shared",
        "systemram": "System Shared",
        "system": "System Shared",
        "igp": "System Shared",
        "edram": "eDRAM",
        "hbm2e": "HBM2e",
        "hbm3e": "HBM3e",
        "gddr5x": "GDDR5X",
        "gddr6x": "GDDR6X",
        "lpddr4x": "LPDDR4X",
        "lpddr5x": "LPDDR5X",
    }
    if low in alias_map:
        return alias_map[low]
    for known in MEM_TYPE_OPTIONS:
        if known.lower().replace(" ", "") == low:
            return known
    # Uppercase standard DRAM/GDDR/HBM prefixes cleanly
    if re.match(r"^(g?ddr|lpddr|hbm|sdr|vram|sgram|cdram|edo|fpm)", low):
        return s.upper().replace(" ", "")
    return s


class GPUSpecsRequest(BaseModel):
    releaseYear: Optional[float] = Field(default=None)
    memSize: Optional[float] = Field(default=None)
    memBusWidth: Optional[float] = Field(default=None)
    gpuClock: float = Field(...)
    memClock: Optional[float] = Field(default=None)
    unifiedShader: Optional[float] = Field(default=None)
    tmu: float = Field(...)
    rop: float = Field(...)
    pixelShader: Optional[float] = Field(default=None)
    vertexShader: Optional[float] = Field(default=None)
    igp: str = Field(default="No")
    bus: str = Field(default="PCIe 4.0 x16")
    memType: str = Field(default="GDDR6")
    productName: Optional[str] = None
    actualManufacturer: Optional[str] = None

    @field_validator("memSize", mode="before")
    @classmethod
    def _v_mem_size(cls, v):
        val = _parse_vram_gb(v)
        if val is not None and val < 0:
            raise ValueError("memSize must be >= 0")
        return val

    @field_validator("gpuClock", "memClock", mode="before")
    @classmethod
    def _v_clocks(cls, v):
        val = _parse_clock_mhz(v)
        if val is not None and val < 0:
            raise ValueError("Clock speed must be >= 0")
        return val

    @field_validator(
        "releaseYear",
        "memBusWidth",
        "unifiedShader",
        "tmu",
        "rop",
        "pixelShader",
        "vertexShader",
        mode="before",
    )
    @classmethod
    def _v_numbers(cls, v):
        val = _parse_numeric_general(v)
        if val is not None and val < 0:
            raise ValueError("Specification value must be >= 0")
        return val

    @field_validator("igp", mode="before")
    @classmethod
    def _v_igp(cls, v):
        return _normalize_igp(v)

    @field_validator("bus", mode="before")
    @classmethod
    def _v_bus(cls, v):
        return _normalize_bus(v)

    @field_validator("memType", mode="before")
    @classmethod
    def _v_mem_type(cls, v):
        return _normalize_mem_type(v)

    @model_validator(mode="after")
    def _harmonize_postel(self):
        # Clamp or drop out-of-range release years gracefully if clearly a typo? Validate reasonable range:
        if self.releaseYear is not None and (self.releaseYear < 1980 or self.releaseYear > 2040):
            raise ValueError("releaseYear should be between 1980 and 2040 (or left blank).")

        # If user typed System Shared with no dedicated VRAM, harmonize IGP status
        if (
            self.memType == "System Shared"
            and self.memSize is None
            and self.memBusWidth is None
            and self.memClock is None
        ):
            self.igp = "Yes"

        if self.igp == "Yes":
            self.memSize = None
            self.memBusWidth = None
            self.memClock = None
            self.memType = "System Shared"

        # Default shader fallback if caller omitted all shader fields
        if (
            self.unifiedShader is None
            and self.pixelShader is None
            and self.vertexShader is None
        ):
            if self.releaseYear is not None and self.releaseYear < 2006:
                self.pixelShader = max(self.rop, 1.0)
                self.vertexShader = 1.0
            else:
                self.unifiedShader = max(self.tmu * 16.0, 64.0)

        return self


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "model_loaded": True,
        "classes": classes,
        "cv_val_f1_macro_mean": model_metadata.get("cv_val_f1_macro_mean"),
        "cv_val_f1_macro_std": model_metadata.get("cv_val_f1_macro_std"),
        "curated_preset_count": len(CURATED_PRESETS),
        "test_preset_count": len(ALL_TEST_PRESETS),
    }


@app.get("/api/options")
def get_options():
    return {
        "bus_options": BUS_OPTIONS,
        "mem_type_options": MEM_TYPE_OPTIONS,
        "igp_options": ["No", "Yes"],
    }


@app.get("/api/presets")
def get_presets():
    return {
        "curated": CURATED_PRESETS,
        "test_gpus": ALL_TEST_PRESETS,
    }


@app.post("/api/predict")
def predict(payload: GPUSpecsRequest):
    try:
        raw_row = {
            col: getattr(payload, col) if getattr(payload, col) is not None else np.nan
            for col in REQUIRED_FEATURES
        }
        X_input = pd.DataFrame([raw_row], columns=REQUIRED_FEATURES)

        pred_label = str(pipeline.predict(X_input)[0])
        proba_vec = pipeline.predict_proba(X_input)[0]

        # Extract exact derived features from our custom pipeline transformers
        pre_pipe = pipeline.named_steps["preprocess"]
        after_bus = pre_pipe.named_steps["bus_parser"].transform(X_input)
        after_phys = pre_pipe.named_steps["physics"].transform(after_bus).iloc[0]

        def _num_or_none(key, scale=1.0, digits=2):
            if key not in after_phys or pd.isna(after_phys[key]):
                return None
            val = float(after_phys[key]) * scale
            if math.isnan(val) or math.isinf(val):
                return None
            return round(val, digits)

        derived_silicon = {
            "architecture_era": "UNIFIED" if float(after_phys["is_unified_arch"]) == 1.0 else "LEGACY",
            "bus_family": str(after_phys["bus_family"]),
            "pcie_gen": _num_or_none("pcie_gen", digits=1),
            "bus_lanes": _num_or_none("bus_lanes", digits=0),
            "shaders_per_tmu": _num_or_none("shaders_per_tmu", digits=2),
            "tmu_per_rop": _num_or_none("tmu_per_rop", digits=2),
            "shaders_per_rop": _num_or_none("shaders_per_rop", digits=2),
            "clock_ratio": _num_or_none("clock_ratio", digits=2),
            "pixel_fillrate_gpix": _num_or_none("pixel_fillrate", scale=0.001, digits=2),
            "texture_fillrate_gtex": _num_or_none("texture_fillrate", scale=0.001, digits=2),
            "mem_bandwidth_index": _num_or_none("mem_bandwidth_proxy", scale=0.001, digits=1),
        }

        ranked = sorted(
            [{"manufacturer": cls, "probability": round(float(p), 4)} for cls, p in zip(classes, proba_vec)],
            key=lambda item: item["probability"],
            reverse=True,
        )

        top1 = ranked[0]
        top2 = ranked[1]
        margin = round(top1["probability"] - top2["probability"], 4)

        if top1["probability"] >= 0.75 and margin >= 0.30:
            confidence_tier = "LOCKED"
        elif top1["probability"] >= 0.50:
            confidence_tier = "CAUTION"
        else:
            confidence_tier = "CONTESTED"

        raw_entropy = -sum(p * math.log(p) for p in proba_vec if p > 0)
        normalized_entropy = round(float(raw_entropy / math.log(len(classes))), 4)

        notes = []
        if payload.memType not in KNOWN_MEM_TYPES:
            notes.append(f"UNSEEN_MEM [{payload.memType}] -> OHE_IGNORE_FALLBACK")
        if payload.bus not in KNOWN_BUSES:
            notes.append(f"CUSTOM_BUS [{payload.bus}] -> PARSED [{derived_silicon['bus_family']}]")
        if payload.igp == "Yes":
            notes.append("IGP_MODE -> STRUCTURAL_ZERO_VRAM_BRANCH")
        if payload.releaseYear is None:
            notes.append("YEAR_NULL -> MEDIAN_IMPUTE + MISSING_FLAG_ACTIVE")

        actual = payload.actualManufacturer
        is_correct = (pred_label == actual) if actual else None

        canonical_input = {
            col: _clean_val(getattr(payload, col)) for col in REQUIRED_FEATURES
        }

        return {
            "product_name": payload.productName or "CUSTOM_SILICON",
            "predicted_manufacturer": pred_label,
            "confidence": top1["probability"],
            "runner_up_manufacturer": top2["manufacturer"],
            "runner_up_probability": top2["probability"],
            "confidence_margin": margin,
            "confidence_tier": confidence_tier,
            "normalized_entropy": normalized_entropy,
            "probabilities": ranked,
            "derived_silicon": derived_silicon,
            "canonical_input": canonical_input,
            "actual_manufacturer": actual,
            "is_correct": is_correct,
            "pipeline_notes": notes,
        }
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Prediction failed: {exc}") from exc


# Serve built React frontend in production (single-service Render deployment)
FRONTEND_DIST = ROOT_DIR / "frontend" / "dist"
if FRONTEND_DIST.is_dir():
    assets_dir = FRONTEND_DIST / "assets"
    fonts_dir = FRONTEND_DIST / "fonts"
    if assets_dir.is_dir():
        app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")
    if fonts_dir.is_dir():
        app.mount("/fonts", StaticFiles(directory=fonts_dir), name="fonts")

    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_spa(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="API endpoint not found")
        candidate = (FRONTEND_DIST / full_path).resolve()
        if full_path and candidate.is_file() and FRONTEND_DIST.resolve() in candidate.parents:
            return FileResponse(candidate)
        return FileResponse(FRONTEND_DIST / "index.html")
