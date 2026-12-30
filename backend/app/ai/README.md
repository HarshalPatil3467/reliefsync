# AI service boundary

Implement model adapters here without coupling ML code to API routes.

- `risk_model/`: Random Forest-compatible risk scorer using rainfall, river levels, population density, elevation, weather severity and historical patterns.
- `allocation_model/`: XGBoost/Random Forest-compatible shelter priority scorer.
- `demand_model/`: LSTM/Prophet-compatible demand forecaster for food, water and medicine.

Until real datasets/models are supplied, the API returns clearly labelled Demo AI Data.
