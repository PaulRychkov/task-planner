# Food table

`internal/foods/foods.tsv.gz` holds nutrients per 100 g and household portions of about 6800 foods. It is built from public USDA data:

- FNDDS 2017–2018 and SR Legacy 2018, CSV from [FoodData Central](https://fdc.nal.usda.gov/download-datasets);
- [Flavonoid values for FNDDS 2017–2018](https://www.ars.usda.gov/northeast-area/beltsville-md-bhnrc/beltsville-human-nutrition-research-center/food-surveys-research-group/docs/fndds-flavonoid-database);
- [Food Patterns Equivalents Database 2017–2018](https://www.ars.usda.gov/northeast-area/beltsville-md-bhnrc/beltsville-human-nutrition-research-center/food-surveys-research-group/docs/fped-databases) for added sugar.

`internal/foods/ru.tsv` gives Russian names, synonyms and recipes (`food*grams ...`) of common dishes. Codes that start with `sr` come from SR Legacy.

```
python build.py <survey csv dir> <sr legacy csv dir> flavval.sas7bdat fped_1718.sas7bdat ../../internal/foods/ru.tsv ../../internal/foods/foods.tsv.gz
```
