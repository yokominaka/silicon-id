
# GPU Manufacturer Classification — End-to-End Scikit-Learn ML Pipeline

An end-to-end, leakage-proof multi-class classification pipeline built with **scikit-learn** that predicts a graphics card's **manufacturer** across **8 vendors** (`NVIDIA`, `AMD`, `ATI`, `Intel`, `Matrox`, `3dfx`, `XGI`, `Sony`) purely from raw hardware engineering specifications—generalizing to **100% unseen silicon chips**.

---

## Problem Statement & Dataset

- **Dataset:** `gpu_specs_v6.csv` ([Kaggle — Graphics Card Full Specs](https://www.kaggle.com/datasets/alanjo/graphics-card-full-specs))
- **Rows:** 2,889 raw records → **2,857 unique GPUs** after removing 32 exact duplicate rows (preventing duplicate leakage across splits).
- **Target (`y`):** `manufacturer` (8 classes, spanning **~141:1 class imbalance** from 1,265 `NVIDIA` rows down to 16 `XGI` and 9 `Sony` rows).
- **Predictive Features (`X`, 13 columns):** `releaseYear`, `memSize`, `memBusWidth`, `gpuClock`, `memClock`, `unifiedShader`, `tmu`, `rop`, `pixelShader`, `vertexShader`, `igp`, `bus`, `memType`.
- **Excluded Leakage Columns:** `productName` and `gpuChip` are dropped from `X` because they directly encode vendor identity; `gpuChip` is retained strictly as grouping metadata for leakage-free splitting and error analysis.

### Key Domain & Data Audit Findings
1. **Structural Missingness (IGPs):** `memSize`, `memBusWidth`, and `memClock` are missing together in 100% of Integrated GPUs (`igp == "Yes"`, `memType == "System Shared"`). These represent physical absence of dedicated VRAM rather than random missing data.
2. **Shader Era Transition:** `unifiedShader` (71.5%, 2005–2023) and legacy `pixelShader`/`vertexShader` (28.5%, 1986–2013) are 100% mutually exclusive across hardware generations.
3. **Missing Release Years:** ~1.5% of rows lack `releaseYear`, heavily concentrated in unreleased/prototype/OEM hardware (including nearly half of all `3dfx` records)—making missingness itself informative.
4. **Rare & Unseen Categories:** Several memory types appear fewer than 5 times, and `LPDDR4X` appears exclusively in the held-out Test set (4 rows), requiring `handle_unknown="ignore"` and infrequent-category handling.

---

## Leakage-Proof Evaluation Strategy

Many graphics cards share the exact same underlying silicon die (`gpuChip`). Splitting rows randomly allows different SKUs of the same chip to appear in both Train and Test:

| Splitting Strategy | Leaked `gpuChip`s Across Train/Test |
| :--- | :---: |
| Standard Stratified `train_test_split` (80/20) | **249 / 474** |
| **Chip-Grouped `StratifiedGroupKFold` (Used)** | **0 / 474** |

- **Locked Holdout Split:** `splits/train.csv` (2,340 rows, 81.9%) and `splits/test.csv` (517 rows, 18.1%), with **0 overlapping `gpuChip`s** and all 8 manufacturers present in both splits.
- **Inner Cross-Validation:** 4-fold `StratifiedGroupKFold(n_splits=4, shuffle=True, random_state=37)` on `splits/train.csv`, verified to contain **all 8 manufacturers in every validation fold** with **0 silicon chip overlap**.

---

## End-to-End Pipeline Architecture (`preprocessing.py`)

All parsing, domain feature engineering, imputation, log-scaling, and encoding live inside a single pickle-safe scikit-learn `Pipeline` so every statistical step refits strictly inside each CV fold:

1. **`BusParserTransformer` (Custom `BaseEstimator` + `TransformerMixin`):**
   - Decomposes raw `bus` strings (e.g., `"PCIe 4.0 x16"`, `"AGP 8x"`, `"Ring Bus"`) into `bus_family`, `pcie_gen`, and `bus_lanes`, with a tunable `drop_original` switch.
2. **`GPUPhysicsFeatureEngineer` (Custom `BaseEstimator` + `TransformerMixin`):**
   - Adds `is_unified_arch` era flag, zero-safe architectural ratios (`tmu_per_rop`, `shaders_per_tmu`, `shaders_per_rop`, `clock_ratio`, `pixel_per_vertex`), and throughput proxies (`pixel_fillrate`, `texture_fillrate`, `mem_bandwidth_proxy`, `shader_compute_proxy`), controlled by tunable `add_ratios` and `add_throughput` flags.
3. **4-Branch `ColumnTransformer`:**
   - **Structural-Zero Numerics & Engineered Features:** Constant `0.0` imputation → clipped `log1p` → `RobustScaler` (routed dynamically via a top-level selector function so toggling ratios/throughput never causes `KeyError`s).
   - **`releaseYear`:** Median imputation with `add_indicator=True` (preserving the unreleased/prototype signal) → `RobustScaler`.
   - **Core Always-Present Numerics (`gpuClock`, `tmu`, `rop`):** Defensive median imputation → `RobustScaler`.
   - **Categorical Features (`igp`, `memType`, `bus_family`, raw `bus`):** Defensive most-frequent imputation → `OneHotEncoder(handle_unknown="ignore", min_frequency=5)`.

---

## Cross-Validation Benchmarks & Hyperparameter Tuning

All models were evaluated on the exact same 4-fold chip-grouped inner CV (`splits/train.csv` only), optimizing **Macro F1** to treat all 8 vendors equally despite 141:1 class imbalance:

| Model Pipeline | Val Macro F1 (Mean ± Std) | Val Balanced Acc | Val Accuracy | Val Log Loss | Val ROC-AUC (W) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `DummyClassifier` (Most Frequent) | `0.0765 ± 0.0055` | `0.1250` | `0.4427` | `20.0867` | `0.5000` |
| `LogisticRegression` (Balanced) | `0.6020 ± 0.0551` | `0.7014` | `0.6781` | `0.7608` | `0.8752` |
| `RandomForestClassifier` (Baseline) | `0.7170 ± 0.0488` | `0.6858` | `0.8566` | `0.4446` | `0.9608` |
| **`RandomForestClassifier` (Tuned Winner)** | **`0.7733 ± 0.0319`** | — | — | **`0.5096`** | — |

### Joint Tuning Takeaways (`RandomizedSearchCV` → `GridSearchCV`)
- Tuning preprocessing switches and `RandomForestClassifier` hyperparameters jointly lifted CV Macro F1 by **+5.63 points** (`0.7170` → **`0.7733`**) while cutting fold-to-fold std to **`±0.0319`**.
- **Winning Configuration:** `add_ratios=True`, `add_throughput=True`, `drop_original=False`, `min_frequency=5`, `n_estimators=300`, `criterion="entropy"`, `max_features=0.5`, `min_samples_leaf=1`, `min_samples_split=2`, `max_depth=None`, `class_weight=None`.
- Increasing `max_features` from `"sqrt"` to `0.5` allowed splits to consistently access high-signal engineered ratios (`shaders_per_tmu`, `tmu_per_rop`) across the ~75 transformed features, lifting `Matrox` OOF recall to **73%**.

---

## Final Held-Out Test Evaluation (`splits/test.csv`)

Evaluated **once** on 517 GPUs built on **100% unseen silicon chips** (never touched during training or tuning):

| Metric | Milestone 5 CV | Held-Out Test (517 Unseen-Chip GPUs) |
| :--- | :---: | :---: |
| **Accuracy** | — | **`0.8008`** (414 / 517) |
| **ROC-AUC (Weighted OvR)** | — | **`0.9427`** |
| **Log Loss** | `0.5096` | **`0.5264`** |
| **Balanced Accuracy** | — | **`0.6443`** |
| **Macro F1** | `0.7733 ± 0.0319` | **`0.6519`** |

### Interpretability (Test-Set Permutation Importance)
Shuffling raw input columns end-to-end through the full pipeline confirmed that silicon core architecture drives predictions:
- **Top Drivers (Log Loss Increase):** `unifiedShader` (`+1.78`), `tmu` (`+0.79`), `rop` (`+0.55`), `bus` (`+0.25`), `releaseYear` (`+0.19`), `gpuClock` (`+0.16`).
- **Top Drivers (Macro F1 Drop):** `tmu` (`-0.304`), `gpuClock` (`-0.253`), `rop` (`-0.228`), `unifiedShader` (`-0.224`).

### Error Analysis & Honest Limitations
- **Strong Generalization Across Major & Niche Vendors:** Unseen `Matrox` (`1/1`) and `Sony` (`1/1`) achieved `1.00` precision and recall; `NVIDIA` (`84%`), `AMD` (`80%`), `ATI` (`80%`), and `Intel` (`71%`) generalized solidly across unseen chips. All 4 unseen `LPDDR4X` (`DG1`) cards scored cleanly with zero encoder errors.
- **Single-Card Macro F1 Sensitivity:** Missing the single `3dfx` test GPU—the original 1996 `Voodoo Graphics 4 MB` (`SST1`, 50 MHz, 1 TMU, 1 ROP), misclassified as `ATI`—accounted for a `-0.125` (`1/8`) shift in Macro F1 on its own.
- **`XGI` Hardware Overlap:** All 6 test `XGI` cards (`XG41`, 2003 Volari V5 series) closely mirrored 2003 NVIDIA GeForce FX specs (`tmu=4, rop=2, gpuClock=325–350 MHz`) and tipped to `NVIDIA` under majority voting—yet the model still ranked `XGI` as the **#2 runner-up at 18%–34% probability**, explaining why Log Loss (`0.5264`) and ROC-AUC (`0.9427`) stayed strong.

---

## Live Inference on Post-2023 GPUs (`predict.py`)

Testing the serialized `models/best_rf_pipeline.joblib` artifact on three brand-new GPUs released **after** the dataset ended:

| Post-2023 GPU | Predicted | Confidence | Top-3 Probabilities |
| :--- | :---: | :---: | :--- |
| **NVIDIA GeForce RTX 5090 (2025)** *(unseen `GDDR7`)* | **NVIDIA** | `52.7%` | NVIDIA `52.7%`, AMD `46.0%`, Intel `1.3%` |
| **AMD Radeon RX 9070 XT (2025)** | **AMD** | `94.7%` | AMD `94.7%`, NVIDIA `5.0%`, Intel `0.3%` |
| **Intel Arc B580 (2024)** *(Battlemage)* | AMD | `94.0%` | AMD `94.0%`, NVIDIA `5.7%`, Intel `0.3%` |

- The pipeline handled unseen **`GDDR7`** cleanly and correctly identified both the 2025 **RTX 5090** and **RX 9070 XT** from their core shader/TMU/ROP ratios.
- The **Arc B580** miss illustrates real-world **temporal/concept drift**: Intel's 2022 training entries listed low placeholder clocks (`300 MHz`) and IGP-heavy ratios, whereas 2024 Battlemage shifted to `2670 MHz` with `16 shaders/TMU` and `2.0 TMU/ROP`—closely resembling AMD's modern RDNA ratios.

---

## Project Structure

```text
Project2_Scikit_Learn/
├── gpu_specs_v6.csv                        # Raw aligned GPU specs dataset
├── splits/
│   ├── train.csv                           # Locked chip-grouped training set (2,340 rows)
│   └── test.csv                            # Locked chip-grouped test set (517 rows)
├── models/
│   ├── best_rf_pipeline.joblib             # Serialized end-to-end tuned Pipeline
│   └── best_rf_metadata.json               # Winning hyperparameters & CV summary
├── preprocessing.py                        # Custom transformers & build_preprocessor()
├── predict.py                              # Standalone schema-validated inference script
├── 01_eda_audit.ipynb                      # Milestone 1: Forensic EDA & leakage lock-in
├── 02_data_splitting.ipynb                 # Milestone 2: Chip-grouped splitting & verification
├── 03_preprocessing_pipeline.ipynb         # Milestone 3: Transformer unit & stress tests
├── 04_baseline_models.ipynb                # Milestone 4: 4-tier baseline CV benchmark
├── 05_hyperparameter_tuning.ipynb          # Milestone 5: RandomizedSearchCV -> GridSearchCV
├── 06_test_evaluation_and_analysis.ipynb   # Milestone 6: Held-out test, importance & errors
└── README.md                               # Project documentation & model card
```

---

## How to Run Standalone Inference

Ensure `pandas`, `numpy`, `scikit-learn`, and `joblib` are installed, then run:

```bash
python predict.py
```

Or import `predict_gpu_manufacturer` from `predict.py` in any Python script to score new GPU spec dictionaries with automatic 13-feature schema validation.
