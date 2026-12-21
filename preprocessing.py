import pandas as pd
import numpy as np
from sklearn.base import BaseEstimator, TransformerMixin
from sklearn.compose import ColumnTransformer, make_column_selector
from sklearn.impute import SimpleImputer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import (
    FunctionTransformer,
    OneHotEncoder,
    RobustScaler,
    StandardScaler,
)

YEAR_COLS = ["releaseYear"]
CORE_NUM_COLS = ["gpuClock", "tmu", "rop"]
EXCLUDED_FROM_STRUCTURAL = set(YEAR_COLS + CORE_NUM_COLS)


def safe_log1p(X):
    """Applies log(1 + x) safely by clipping any unexpected negative values to 0."""
    return np.log1p(np.clip(X, 0, None))


def select_structural_zero_cols(df):
    """Dynamically selects all numeric columns except releaseYear and core always-present specs.
    This prevents KeyErrors when add_ratios or add_throughput are toggled off during tuning!
    """
    return [ c for c in df.select_dtypes(include=["number"]).columns if c not in EXCLUDED_FROM_STRUCTURAL]


class BusParserTransformer(BaseEstimator, TransformerMixin):

    def __init__(self, drop_original=True):
        self.drop_original = drop_original

    def fit(self, X, y=None):
        self.feature_names_out_ = self.transform(X.iloc[:1]).columns.to_numpy()
        return self

    def get_feature_names_out(self, input_features=None):
        return self.feature_names_out_

    def transform(self, X):
        X_out = X.copy()

        for col in X_out.select_dtypes(include=["object", "string"]).columns:
            X_out[col] = X_out[col].where(X_out[col].isna(), X_out[col].astype(str).str.strip())

        bus_str = X_out["bus"].fillna("Unknown").astype(str)

        conditions = [
            bus_str.str.contains(r"^PCIe", case=False, na=False),
            bus_str.str.contains(r"^AGP", case=False, na=False),
            bus_str.str.contains(r"^MXM", case=False, na=False),
            bus_str.str.contains(r"^PCI", case=False, na=False),
            bus_str.str.contains(r"^IGP$", case=False, na=False),
            bus_str.str.contains(r"^Ring Bus$", case=False, na=False),
        ]

        choices = ["PCIe", "AGP", "MXM", "PCI", "IGP", "Ring Bus"]
        X_out["bus_family"] = np.select(conditions, choices, default="Other")

        pcie_gen = bus_str.str.extract(r"PCIe\s*(\d+(?:\.\d+)?)", expand=False)
        X_out["pcie_gen"] = pd.to_numeric(pcie_gen, errors="coerce").fillna(0.0)

        lanes = bus_str.str.extract(r"(?:x(\d+)|(\d+)x)", expand=True)
        X_out["bus_lanes"] = pd.to_numeric(
            lanes[0].fillna(lanes[1]), errors="coerce"
        ).fillna(0.0)

        if self.drop_original:
            X_out = X_out.drop(columns=["bus"])
        return X_out
        


class GPUPhysicsFeatureEngineer(BaseEstimator, TransformerMixin):

    def __init__(self, add_ratios=True, add_throughput=True):
        self.add_ratios = add_ratios
        self.add_throughput = add_throughput

    def fit(self, X, y=None):
        self.feature_names_out_ = self.transform(X.iloc[:1]).columns.to_numpy()
        return self

    def get_feature_names_out(self, input_features=None):
        return self.feature_names_out_

    def transform(self, X):
        X_out = X.copy()

        # Architecture era flag: 1 = modern unified shader, 0 = pre-2006 legacy pixel/vertex
        X_out["is_unified_arch"] = X_out["unifiedShader"].notna().astype(float)

        if self.add_ratios:
            X_out["tmu_per_rop"] = X_out["tmu"] / X_out["rop"].replace(0, np.nan)
            X_out["shaders_per_tmu"] = X_out["unifiedShader"] / X_out["tmu"].replace(
                0, np.nan
            )
            X_out["shaders_per_rop"] = X_out["unifiedShader"] / X_out["rop"].replace(
                0, np.nan
            )
            X_out["clock_ratio"] = X_out["gpuClock"] / X_out["memClock"].replace(
                0, np.nan
            )
            X_out["pixel_per_vertex"] = X_out["pixelShader"] / X_out[
                "vertexShader"
            ].replace(0, np.nan)

        if self.add_throughput:
            X_out["pixel_fillrate"] = X_out["gpuClock"] * X_out["rop"]
            X_out["texture_fillrate"] = X_out["gpuClock"] * X_out["tmu"]
            X_out["mem_bandwidth_proxy"] = X_out["memClock"] * X_out["memBusWidth"]
            X_out["shader_compute_proxy"] = X_out["gpuClock"] * X_out["unifiedShader"]

        return X_out


def build_preprocessor(
    drop_original_bus=True,
    add_ratios=True,
    add_throughput=True,
    use_log=True,
    scaler="robust",
    min_frequency=5,
):
    def _make_scaler():
        if scaler == "robust":
            return RobustScaler()
        if scaler == "standard":
            return StandardScaler()
        if scaler is None or scaler == "passthrough":
            return "passthrough"
        raise ValueError(f"unsupported scaler: {scaler}")

    log_step = (
        FunctionTransformer(safe_log1p, feature_names_out="one-to-one")
        if use_log
        else "passthrough"
    )
    # for structural zero hardware numerics. missing means absent the on the gpu (igp or different shader era) - > fills it with 0
    structural_num_pipe = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="constant", fill_value=0.0)),
            ("log1p", log_step),
            ("scaler", _make_scaler()),
        ]
    )

    year_pipe = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="median", add_indicator=True)),
            ("scaler", _make_scaler()),
        ]
    )

    # Branch 3: for Always-present core specs (gpuClock, tmu, rop) with median imputer:
    core_num_pipe = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="median")),
            ("scaler", _make_scaler()),
        ]
    )

    # Branch 4: Categorical columns (igp, memType, bus_family, and raw bus if kept)
    # handle_unknown="ignore" prevents crashes on unseen Test categories like LPDDR4X
    cat_pipe = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="most_frequent")),
            (
                "ohe",
                OneHotEncoder(
                    handle_unknown="ignore",
                    min_frequency=min_frequency,
                    sparse_output=False,
                ),
            ),
        ]
    )

    column_transformer = ColumnTransformer(
        transformers=[
            ("structural_num", structural_num_pipe, select_structural_zero_cols),
            ("year", year_pipe, YEAR_COLS),
            ("core_num", core_num_pipe, CORE_NUM_COLS),
            ("cat",cat_pipe,make_column_selector(dtype_include=["object","string","category"])),
            
        ],
        remainder="drop",
        verbose_feature_names_out=True
    )

    return Pipeline(
        steps=[
            ("bus_parser", BusParserTransformer(drop_original=drop_original_bus)),
            (
                "physics",
                GPUPhysicsFeatureEngineer(
                    add_ratios=add_ratios, add_throughput=add_throughput
                ),
            ),
            ("columns", column_transformer),
        ]
    )
