#!/usr/bin/env node
// Superseded (Nov 30 2026, integration lane 2): the spike's raw-bin path is gone; tests/prebuilt-image.cjs builds the island in image mode
// from the streamed packs and checks 977/977 chunks bit-identical + world data + final scene. This runs it without the poison.
// usage: node --expose-gc tests/prebuilt-island.cjs   (run scripts/bake-island.cjs first)
process.env.POISON='0';require('./prebuilt-image.cjs');
