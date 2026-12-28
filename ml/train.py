"""Rebuild synthetic Algerian records, preprocessing, models and held-out metrics."""
import csv
import json
import math
import random
from pathlib import Path
from statistics import mean, median

ROOT = Path(__file__).parent
rng = random.Random(41207)
regions = {'Algiers': ('Hydra', 220000), 'Oran': ('Bir El Djir', 163000),
           'Constantine': ('El Khroub', 112000), 'Setif': ('El Eulma', 103000),
           'Bejaia': ('Tichy', 138000), 'Blida': ('Boufarik', 125000)}
categories = {'apartment': 1, 'house': 1.12, 'villa': 1.42}
conditions = {'renovation needed': .78, 'good': 1, 'renovated': 1.18}
numeric = ['logArea', 'bedrooms', 'bathrooms', 'age', 'floor', 'parking', 'amenities']
choices = {'city': [v[0] for v in regions.values()], 'category': list(categories),
           'condition': list(conditions)}

def generate():
    rows = []
    for i in range(12000):
        wilaya = rng.choice(list(regions))
        city, base = regions[wilaya]
        kind = rng.choices(list(categories), [65, 25, 10])[0]
        purpose = rng.choice(['sale', 'rent'])
        age = min(75, int(rng.expovariate(1/17)))
        condition = rng.choices(list(conditions), [age+1, 65, 30])[0]
        area = round(min(600, max(27, rng.lognormvariate(math.log({'villa':230,'house':145,'apartment':86}[kind]), .34))), 2)
        beds = max(1, round(area / rng.uniform(28, 47)))
        baths = max(1, round(beds / 2.6))
        floor = rng.randint(0, 10) if kind == 'apartment' else 0
        parking = int(rng.random() < (.8 if kind == 'villa' else .45))
        amenities = rng.randint(0,4)
        monthly = base * (.0033 if purpose == 'rent' else 1)
        noise = rng.gauss(0,.16) + (rng.gauss(0,.48) if rng.random()<.025 else 0)
        price = monthly * area**.98 * categories[kind] * conditions[condition] * math.exp(
            -.002*age + .054*parking + .025*amenities + .012*baths + noise)
        rows.append(dict(wilaya=wilaya, city=city, category=kind, purpose=purpose, area=area,
                         bedrooms=beds, bathrooms=baths, condition=condition, age=age, floor=floor,
                         parking=parking, amenities=amenities, period='monthly' if purpose=='rent' else 'sale',
                         price=round(price)))
    return rows

def vector(row):
    return [1, math.log(row['area'])] + [row[k] for k in numeric[1:]] + [
        int(row[k]==value) for k, values in choices.items() for value in values[1:]]

def fit(rows):
    n = len(vector(rows[0]))
    gram = [[0.]*(n+1) for _ in range(n)]
    for row in rows:
        x = vector(row)
        for i, a in enumerate(x):
            if a:
                for j, b in enumerate(x): gram[i][j] += a*b
                gram[i][-1] += a*math.log(row['price'])
    for i in range(n):
        gram[i][i] += .001
    for i in range(n):
        pivot = gram[i][i]
        gram[i] = [v/pivot for v in gram[i]]
        for j in range(n):
            if j != i:
                factor = gram[j][i]
                gram[j] = [v-factor*w for v,w in zip(gram[j],gram[i])]
    return [r[-1] for r in gram]

def predict(row, weights):
    return math.exp(sum(a*b for a,b in zip(vector(row),weights)))

def scores(actual, predicted):
    errors = [a-b for a,b in zip(actual,predicted)]
    mse = mean(e*e for e in errors)
    avg = mean(actual)
    return dict(MAE=round(mean(map(abs,errors))), RMSE=round(math.sqrt(mse)),
                R2=round(1-mse/mean((a-avg)**2 for a in actual),4))

rows = generate()
with (ROOT/'synthetic.csv').open('w',newline='') as f:
    writer = csv.DictWriter(f,fieldnames=rows[0]); writer.writeheader(); writer.writerows(rows)
models, metrics = {}, {}
for purpose in ('sale','rent'):
    groups = {}
    for row in rows:
        if row['purpose'] == purpose:
            groups.setdefault(tuple(vector(row)), []).append(row)
    keys = list(groups); rng.shuffle(keys)
    def subset(start,end):
        return [r for k in keys[int(len(keys)*start):int(len(keys)*end)] for r in groups[k]]
    train, calibration, test = subset(0,.7), subset(.7,.85), subset(.85,1)
    weights = fit(train)
    residuals = sorted(abs(math.log(r['price']/predict(r,weights))) for r in calibration)
    radius = residuals[math.ceil(.9*(len(residuals)+1))-1]
    models[purpose] = dict(weights=weights, logRadius=radius)
    baseline = median(r['price'] for r in train)
    actual = [r['price'] for r in test]
    metrics[purpose] = dict(training=len(train),calibration=len(calibration),heldOut=len(test),
        medianBaseline=scores(actual,[baseline]*len(test)),
        logLinear=scores(actual,[predict(r,weights) for r in test]),
        intervalCoverage=round(mean(abs(math.log(r['price']/predict(r,weights)))<=radius for r in test),3))
for name, data in [('model', dict(choices=choices,numeric=numeric,models=models)),('metrics',metrics)]:
    (ROOT/(name+'.json')).write_text(json.dumps(data,indent=2)+'\n')
