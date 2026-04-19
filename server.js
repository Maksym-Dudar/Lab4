const express = require("express");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

let distributionNetworks = [
  {
    id: 1,
    name: "Feeder-Center",
    voltage: 10,
    length: 18.7,
    activePower: 4200,
    reactivePower: 1650,
    current: 285,
    losses: 132,
    substationCount: 4,
    substations: [
      { id: 101, name: "TP-101", status: "active", loadKw: 960 },
      { id: 102, name: "TP-102", status: "active", loadKw: 1110 },
      { id: 103, name: "TP-103", status: "maintenance", loadKw: 0 },
      { id: 104, name: "TP-104", status: "active", loadKw: 1210 }
    ]
  },
  {
    id: 2,
    name: "Feeder-Industrial",
    voltage: 10,
    length: 24.3,
    activePower: 5600,
    reactivePower: 2100,
    current: 365,
    losses: 190,
    substationCount: 5,
    substations: [
      { id: 201, name: "TP-201", status: "active", loadKw: 1380 },
      { id: 202, name: "TP-202", status: "active", loadKw: 1240 },
      { id: 203, name: "TP-203", status: "active", loadKw: 970 },
      { id: 204, name: "TP-204", status: "alarm", loadKw: 680 },
      { id: 205, name: "TP-205", status: "active", loadKw: 1330 }
    ]
  }
];

const numberFields = [
  "voltage",
  "length",
  "activePower",
  "reactivePower",
  "current",
  "losses",
  "substationCount"
];

function httpError(status, message, details) {
  const error = new Error(message);
  error.status = status;
  error.details = details;
  return error;
}

function parseId(value) {
  const id = Number.parseInt(value, 10);
  if (!Number.isInteger(id) || id <= 0) {
    throw httpError(400, "id must be a positive integer");
  }
  return id;
}

function normalizeSubstations(substations, count) {
  if (substations === undefined) {
    return Array.from({ length: count }, (_, i) => ({
      id: i + 1,
      name: `TP-${String(i + 1).padStart(3, "0")}`,
      status: "active",
      loadKw: 0
    }));
  }

  if (!Array.isArray(substations)) {
    throw httpError(400, "substations must be an array");
  }

  if (substations.length !== count) {
    throw httpError(
      400,
      "substationCount must match substations length",
      { substationCount: count, substationsLength: substations.length }
    );
  }

  return substations.map((substation, index) => {
    if (typeof substation !== "object" || substation === null) {
      throw httpError(400, `substation at index ${index} must be an object`);
    }

    return {
      id: Number.isInteger(substation.id) ? substation.id : index + 1,
      name: typeof substation.name === "string" && substation.name.trim() !== ""
        ? substation.name.trim()
        : `TP-${String(index + 1).padStart(3, "0")}`,
      status: typeof substation.status === "string" ? substation.status : "active",
      loadKw: Number.isFinite(substation.loadKw) ? substation.loadKw : 0
    };
  });
}

function validateNetworkPayload(payload) {
  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
    throw httpError(400, "request body must be a JSON object");
  }

  if (typeof payload.name !== "string" || payload.name.trim() === "") {
    throw httpError(400, "name is required and must be a non-empty string");
  }

  for (const field of numberFields) {
    if (!Object.prototype.hasOwnProperty.call(payload, field)) {
      throw httpError(400, `${field} is required`);
    }

    if (!Number.isFinite(payload[field])) {
      throw httpError(400, `${field} must be a finite number`);
    }
  }

  if (Object.prototype.hasOwnProperty.call(payload, "substationCount")) {
    if (!Number.isInteger(payload.substationCount) || payload.substationCount < 0) {
      throw httpError(400, "substationCount must be an integer >= 0");
    }
  }

  if (Object.prototype.hasOwnProperty.call(payload, "voltage") && payload.voltage <= 0) {
    throw httpError(400, "voltage must be > 0");
  }

  if (Object.prototype.hasOwnProperty.call(payload, "length") && payload.length < 0) {
    throw httpError(400, "length must be >= 0");
  }

  if (Object.prototype.hasOwnProperty.call(payload, "losses") && payload.losses < 0) {
    throw httpError(400, "losses must be >= 0");
  }

  if (Object.prototype.hasOwnProperty.call(payload, "activePower") && payload.activePower < 0) {
    throw httpError(400, "activePower must be >= 0");
  }

  if (Object.prototype.hasOwnProperty.call(payload, "reactivePower") && payload.reactivePower < 0) {
    throw httpError(400, "reactivePower must be >= 0");
  }

  if (Object.prototype.hasOwnProperty.call(payload, "current") && payload.current < 0) {
    throw httpError(400, "current must be >= 0");
  }
}

function findNetworkById(id) {
  return distributionNetworks.find((network) => network.id === id);
}

function classifyLosses(lossPercent) {
  if (lossPercent < 3) return "low";
  if (lossPercent < 7) return "medium";
  return "high";
}

app.get("/", (req, res) => {
  res.json({
    message: "Variant 7 REST API is running",
    endpoints: [
      "GET /api/distribution-networks",
      "GET /api/distribution-networks/:id",
      "GET /api/distribution-networks/:id/losses",
      "GET /api/distribution-networks/:id/substations",
      "POST /api/distribution-networks",
      "PUT /api/distribution-networks/:id"
    ]
  });
});

app.get("/api/distribution-networks", (req, res) => {
  const {
    name,
    minVoltage,
    maxVoltage,
    minLosses,
    maxLosses,
    sortBy = "id",
    order = "asc"
  } = req.query;

  let result = [...distributionNetworks];

  if (name) {
    const nameQuery = String(name).toLowerCase();
    result = result.filter((network) => network.name.toLowerCase().includes(nameQuery));
  }

  if (minVoltage !== undefined) {
    const value = Number(minVoltage);
    if (!Number.isFinite(value)) throw httpError(400, "minVoltage must be a number");
    result = result.filter((network) => network.voltage >= value);
  }

  if (maxVoltage !== undefined) {
    const value = Number(maxVoltage);
    if (!Number.isFinite(value)) throw httpError(400, "maxVoltage must be a number");
    result = result.filter((network) => network.voltage <= value);
  }

  if (minLosses !== undefined) {
    const value = Number(minLosses);
    if (!Number.isFinite(value)) throw httpError(400, "minLosses must be a number");
    result = result.filter((network) => network.losses >= value);
  }

  if (maxLosses !== undefined) {
    const value = Number(maxLosses);
    if (!Number.isFinite(value)) throw httpError(400, "maxLosses must be a number");
    result = result.filter((network) => network.losses <= value);
  }

  const sortableFields = ["id", "name", "voltage", "length", "activePower", "losses", "substationCount"];
  if (!sortableFields.includes(sortBy)) {
    throw httpError(400, `sortBy must be one of: ${sortableFields.join(", ")}`);
  }

  if (!["asc", "desc"].includes(order)) {
    throw httpError(400, "order must be 'asc' or 'desc'");
  }

  result.sort((a, b) => {
    const left = a[sortBy];
    const right = b[sortBy];

    if (typeof left === "string") {
      return order === "asc" ? left.localeCompare(right) : right.localeCompare(left);
    }

    return order === "asc" ? left - right : right - left;
  });

  res.json({
    total: result.length,
    data: result
  });
});

app.get("/api/distribution-networks/:id", (req, res) => {
  const id = parseId(req.params.id);
  const network = findNetworkById(id);

  if (!network) {
    throw httpError(404, "distribution network not found", { id });
  }

  res.json(network);
});

app.get("/api/distribution-networks/:id/losses", (req, res) => {
  const id = parseId(req.params.id);
  const network = findNetworkById(id);

  if (!network) {
    throw httpError(404, "distribution network not found", { id });
  }

  const activePower = network.activePower || 0;
  const losses = network.losses || 0;
  const length = network.length || 0;
  const lossPercent = activePower > 0 ? (losses / activePower) * 100 : 0;
  const specificLossPerKm = length > 0 ? losses / length : 0;

  res.json({
    id: network.id,
    name: network.name,
    lossesKw: losses,
    lossPercentOfActivePower: Number(lossPercent.toFixed(2)),
    specificLossPerKm: Number(specificLossPerKm.toFixed(2)),
    level: classifyLosses(lossPercent),
    recommendation:
      lossPercent >= 7
        ? "Inspect overloaded feeders and reactive compensation settings"
        : "Losses are within expected range"
  });
});

app.get("/api/distribution-networks/:id/substations", (req, res) => {
  const id = parseId(req.params.id);
  const network = findNetworkById(id);

  if (!network) {
    throw httpError(404, "distribution network not found", { id });
  }

  res.json({
    id: network.id,
    name: network.name,
    substationCount: network.substationCount,
    substations: network.substations
  });
});

app.post("/api/distribution-networks", (req, res) => {
  validateNetworkPayload(req.body);

  const nextId = distributionNetworks.length
    ? Math.max(...distributionNetworks.map((network) => network.id)) + 1
    : 1;

  const substationCount = req.body.substationCount;

  const newNetwork = {
    id: nextId,
    name: req.body.name.trim(),
    voltage: req.body.voltage,
    length: req.body.length,
    activePower: req.body.activePower,
    reactivePower: req.body.reactivePower,
    current: req.body.current,
    losses: req.body.losses,
    substationCount,
    substations: normalizeSubstations(req.body.substations, substationCount)
  };

  distributionNetworks.push(newNetwork);
  res.status(201).json(newNetwork);
});

app.put("/api/distribution-networks/:id", (req, res) => {
  const id = parseId(req.params.id);
  const index = distributionNetworks.findIndex((network) => network.id === id);

  if (index === -1) {
    throw httpError(404, "distribution network not found", { id });
  }

  validateNetworkPayload(req.body);

  const updatedNetwork = {
    id,
    name: req.body.name.trim(),
    voltage: req.body.voltage,
    length: req.body.length,
    activePower: req.body.activePower,
    reactivePower: req.body.reactivePower,
    current: req.body.current,
    losses: req.body.losses,
    substationCount: req.body.substationCount,
    substations: normalizeSubstations(req.body.substations, req.body.substationCount)
  };

  distributionNetworks[index] = updatedNetwork;
  res.json(updatedNetwork);
});

app.use((req, res) => {
  res.status(404).json({
    error: "Route not found",
    path: req.originalUrl
  });
});

app.use((error, req, res, next) => {
  const status = error.status || 500;

  if (status >= 500) {
    console.error(error);
  }

  res.status(status).json({
    error: error.message || "Internal Server Error",
    details: error.details || null
  });
});

app.listen(PORT, () => {
  console.log(`Server is running at http://localhost:${PORT}`);
});
