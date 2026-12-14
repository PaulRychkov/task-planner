import collections
import csv
import gzip
import io
import pathlib
import re
import sys

import sas7bdat

DIRECT = {
    "kcal": 1008, "protein": 1003, "fat": 1004, "carbs": 1005, "fiber": 1079, "sugar": 2000,
    "saturated": 1258, "cholesterol": 1253, "alcohol": 1018, "caffeine": 1057, "water": 1051,
    "potassium": 1092, "calcium": 1087, "magnesium": 1090, "phosphorus": 1091, "iron": 1089,
    "zinc": 1095, "copper": 1098, "selenium": 1103,
    "vitamin_a": 1106, "vitamin_c": 1162, "vitamin_d": 1114, "vitamin_e": 1109, "vitamin_k": 1185,
    "vitamin_b1": 1165, "vitamin_b2": 1166, "vitamin_b3": 1167, "vitamin_b6": 1175,
    "vitamin_b9": 1190, "vitamin_b12": 1178, "choline": 1180,
}
SODIUM = 1093
OMEGA3 = (1270, 1276, 1278, 1280, 1272)
EPA_DHA = (1278, 1272)
CAROTENOIDS = (1107, 1108, 1120, 1122, 1123)
TOTAL_FLAVONOIDS = 7000

SALT_PER_SODIUM = 2.5
GRAMS_PER_SUGAR_TEASPOON = 4.2

BABY_FOOD = ("117", "67")
INGREDIENT_ONLY = "9999"
PORTIONS = 5

SR_ONLY = {"manganese": 1101, "vitamin_b5": 1170, "trans": 1257}
ANIMAL_CATEGORIES = {"1", "5", "10", "13", "15", "17"}

KEYS = [*DIRECT, "salt", "omega3", "epa_dha", "carotenoids", "flavonoids", "added_sugar", *SR_ONLY]


def rows(path):
    with open(path, encoding="utf-8", newline="") as f:
        yield from csv.DictReader(f)


def short(value):
    if value is None:
        return ""
    return f"{value:.3g}" if value < 1000 else f"{value:.0f}"


def portions(folder, code):
    out = collections.defaultdict(list)
    for r in sorted(rows(folder / "food_portion.csv"), key=lambda r: int(r["seq_num"] or 0)):
        grams = float(r["gram_weight"] or 0)
        name = r["portion_description"].strip()
        if grams > 0 and r["fdc_id"] in code and name != "Quantity not specified":
            if len(out[code[r["fdc_id"]]]) < PORTIONS:
                out[code[r["fdc_id"]]].append(f"{name}={grams:g}")
    return out


def known_sum(got, ids, scale=1.0):
    known = [got[i] for i in ids if i in got]
    return sum(known) * scale if known else None


def common(got):
    value = {key: got.get(i) for key, i in (DIRECT | SR_ONLY).items()}
    value["salt"] = known_sum(got, [SODIUM], SALT_PER_SODIUM / 1000)
    value["omega3"] = known_sum(got, OMEGA3)
    value["epa_dha"] = known_sum(got, EPA_DHA, 1000)
    value["carotenoids"] = known_sum(got, CAROTENOIDS, 1 / 1000)
    return value


def amounts(folder, wanted):
    raw = collections.defaultdict(dict)
    for r in rows(folder / "food_nutrient.csv"):
        if r["fdc_id"] in wanted:
            raw[wanted[r["fdc_id"]]][int(r["nutrient_id"])] = float(r["amount"] or 0)
    return raw


def referenced(names):
    with open(names, encoding="utf-8") as f:
        return {i for line in f for i in re.findall(r"\bsr(\d+)\b", line)}


def staples(folder, names):
    wanted = {i: "sr" + i for i in referenced(names)}
    foods = {r["fdc_id"]: r for r in rows(folder / "food.csv") if r["fdc_id"] in wanted}
    if len(foods) != len(wanted):
        raise SystemExit(f"no such foods: {set(wanted) - set(foods)}")
    raw = amounts(folder, wanted)
    for i, c in sorted(wanted.items(), key=lambda x: int(x[0])):
        value = common(raw[c])
        value["flavonoids"] = 0.0 if foods[i]["food_category_id"] in ANIMAL_CATEGORIES else None
        value["added_sugar"] = 0.0 if not value["sugar"] else None
        yield c, foods[i]["description"].strip(), "", value


def main(survey, staple, flavonoids, patterns, names, target):
    survey = pathlib.Path(survey)
    code = {r["fdc_id"]: r["food_code"] for r in rows(survey / "survey_fndds_food.csv")}
    name = {code[r["fdc_id"]]: r["description"].strip() for r in rows(survey / "food.csv") if r["fdc_id"] in code}
    raw = amounts(survey, code)
    flavonoid = {
        str(int(r["Food_code"])): r["Nutrient_value"]
        for r in sas7bdat.read(flavonoids) if r["Nutrient_Code"] == TOTAL_FLAVONOIDS
    }
    sugar = {str(int(r["FOODCODE"])): r["ADD_SUGARS"] for r in sas7bdat.read(patterns)}
    size = portions(survey, code)

    text = io.StringIO()
    text.write("\t".join(["code", "name", "portions", *KEYS]) + "\n")
    table = []
    for c in sorted(name):
        if c.startswith(BABY_FOOD) or c.startswith(INGREDIENT_ONLY):
            continue
        value = common(raw[c])
        value["flavonoids"] = flavonoid[c]
        value["added_sugar"] = min(sugar[c] * GRAMS_PER_SUGAR_TEASPOON, value["sugar"])
        table.append((c, name[c], "|".join(size[c]), value))
    table.extend(staples(pathlib.Path(staple), names))
    for c, title, parts, value in table:
        text.write("\t".join([c, title, parts, *(short(value[k]) for k in KEYS)]) + "\n")
    with open(target, "wb") as f, gzip.GzipFile(fileobj=f, mode="wb", compresslevel=9, mtime=0) as z:
        z.write(text.getvalue().encode())
    print(len(table), "foods,", pathlib.Path(target).stat().st_size, "bytes")


if __name__ == "__main__":
    main(*sys.argv[1:7])
