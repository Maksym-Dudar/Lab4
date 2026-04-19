# Lab 4 - Variant 7

REST API for **Distribution Network 10 kV** (Node.js + Express).

## Run

```bash
npm install
npm run dev
```

or

```bash
npm start
```

Server: `http://localhost:3000`

## Required endpoints (variant 7)

- `GET /api/distribution-networks`
- `GET /api/distribution-networks/:id`
- `GET /api/distribution-networks/:id/losses`
- `GET /api/distribution-networks/:id/substations`
- `POST /api/distribution-networks`
- `PUT /api/distribution-networks/:id`

## Example requests

```bash
curl http://localhost:3000/api/distribution-networks
```

```bash
curl http://localhost:3000/api/distribution-networks/1
```

```bash
curl http://localhost:3000/api/distribution-networks/1/losses
```

```bash
curl http://localhost:3000/api/distribution-networks/1/substations
```

```bash
curl -X POST http://localhost:3000/api/distribution-networks \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Feeder-North",
    "voltage": 10,
    "length": 16.2,
    "activePower": 3900,
    "reactivePower": 1440,
    "current": 254,
    "losses": 118,
    "substationCount": 3
  }'
```

```bash
curl -X PUT http://localhost:3000/api/distribution-networks/1 \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Feeder-Center-Updated",
    "voltage": 10,
    "length": 19.4,
    "activePower": 4300,
    "reactivePower": 1710,
    "current": 292,
    "losses": 140,
    "substationCount": 4
  }'
```

## Extra functionality

- Filtering: `name`, `minVoltage`, `maxVoltage`, `minLosses`, `maxLosses`
- Sorting: `sortBy` and `order`
  - example: `/api/distribution-networks?minLosses=100&sortBy=losses&order=desc`
- Validation and centralized error handling
