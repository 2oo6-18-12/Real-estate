"""Train from UCI 477 or predict using a trusted, locally trained artifact."""
import json
import sys
from pathlib import Path
import joblib
import pandas as pd
from sklearn.dummy import DummyRegressor
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, root_mean_squared_error, r2_score

ROOT = Path(__file__).resolve().parent
FEATURES = ["age", "stationDistance", "stores", "latitude", "longitude"]
ARTIFACT = ROOT / "forest.joblib"

def train():
    df = pd.read_excel(next((ROOT / "source").glob("*.xlsx")))
    df.columns = ["id", "date", *FEATURES, "target"]
    df = df.drop(columns="id").apply(pd.to_numeric, errors="coerce").dropna().drop_duplicates()
    df = df[df.target > 0].sort_values("date")
    cutoff = df.date.quantile(.8)
    train, test = df[df.date < cutoff], df[df.date >= cutoff]
    metrics = {"train": len(train), "test": len(test), "cutoff": cutoff}
    for name, model in [("baseline", DummyRegressor(strategy="mean")), ("forest", RandomForestRegressor(n_estimators=200, min_samples_leaf=3, random_state=42))]:
        model.fit(train[FEATURES], train.target)
        pred = model.predict(test[FEATURES])
        metrics[name] = dict(MAE=mean_absolute_error(test.target,pred), RMSE=root_mean_squared_error(test.target,pred), R2=r2_score(test.target,pred))
    joblib.dump(model, ARTIFACT, compress=3)
    (ROOT/"metrics.json").write_text(json.dumps(metrics,indent=2))
    print(json.dumps(metrics))

if __name__ == "__main__":
    if sys.argv[1] == "train":
        train()
    else:
        values = json.load(sys.stdin)
        prediction = joblib.load(ARTIFACT).predict(pd.DataFrame([values], columns=FEATURES))[0]
        print(json.dumps({"twdPerPing": round(prediction * 10000, 2)}))
