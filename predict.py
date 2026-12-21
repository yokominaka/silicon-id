from pathlib import Path
import joblib
import numpy as np
import pandas as pd

feature_cols=[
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


def predict_gpu_manufacturer(gpu_specs, model_path=Path("models/best_rf_pipeline.joblib"), top_k=3):
    """Predicts GPU manufacturer and top-k class probabilities from raw GPU specs."""
    if isinstance(gpu_specs, dict):
        gpu_specs = [gpu_specs]

    df = pd.DataFrame(gpu_specs)
    model = joblib.load(model_path)

    missing = sorted(set(feature_cols) - set(df.columns))
    if missing:
        raise ValueError(f"Missing required feature columns: {missing}")

    X = df[feature_cols].copy()

    preds = model.predict(X)
    probas = model.predict_proba(X)
    classes = model.classes_

    results = []
    for i in range(len(X)):
        ranked = sorted(
            zip(classes, probas[i]), key=lambda pair: pair[1], reverse=True
        )
        results.append({
            "productName": df["productName"].iloc[i] if "productName" in df.columns else f"GPU_{i}",
            "predicted_manufacturer": preds[i],
            "confidence": round(float(ranked[0][1]), 4),
            "top_3": [(vendor, round(float(prob), 4)) for vendor, prob in ranked[:top_k]],
        })

    return results


if __name__ == "__main__":
    future_gpus = [
        {
            "productName": "NVIDIA GeForce RTX 5090 (2025)",
            "releaseYear": 2025,
            "memSize": 32.0,
            "memBusWidth": 512.0,
            "gpuClock": 2017,
            "memClock": 1750.0,
            "unifiedShader": 21760.0,
            "tmu": 680,
            "rop": 176,
            "pixelShader": np.nan,
            "vertexShader": np.nan,
            "igp": "No",
            "bus": "PCIe 5.0 x16",
            "memType": "GDDR7",
        },
        {
            "productName": "AMD Radeon RX 9070 XT (2025)",
            "releaseYear": 2025,
            "memSize": 16.0,
            "memBusWidth": 256.0,
            "gpuClock": 2400,
            "memClock": 2518.0,
            "unifiedShader": 4096.0,
            "tmu": 256,
            "rop": 128,
            "pixelShader": np.nan,
            "vertexShader": np.nan,
            "igp": "No",
            "bus": "PCIe 5.0 x16",
            "memType": "GDDR6",
        },
        {
            "productName": "Intel Arc B580 (2024)",
            "releaseYear": 2024,
            "memSize": 12.0,
            "memBusWidth": 192.0,
            "gpuClock": 2670,
            "memClock": 2375.0,
            "unifiedShader": 2560.0,
            "tmu": 160,
            "rop": 80,
            "pixelShader": np.nan,
            "vertexShader": np.nan,
            "igp": "No",
            "bus": "PCIe 4.0 x8",
            "memType": "GDDR6",
        },
    ]

    predictions = predict_gpu_manufacturer(future_gpus)
    for res in predictions:
        top3_str = ", ".join(f"{v}: {p*100:.1f}%" for v, p in res["top_3"])
        print(f"{res['productName']:<34} -> {res['predicted_manufacturer']:<6} ({res['confidence']*100:.1f}%) | Top-3: {top3_str}")