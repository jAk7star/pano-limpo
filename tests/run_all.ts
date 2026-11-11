/**
 * ============================================================================
 * ALL TIERS RUNNER — ELITE-BOT / HOMEM ACIMA DA MÉDIA
 * ============================================================================
 * Aggregates and runs all 4 test tiers:
 * - Tier 1: Feature Coverage (F1-F24)
 * - Tier 2: Boundary Value Analysis & Corner Cases
 * - Tier 3: Cross-Feature Integration Contracts
 * - Tier 4: Real-World Scenarios & QA Benchmark Fixture
 *
 * Usage:
 *   npx tsx tests/run_all.ts
 *   or
 *   node --import tsx tests/run_all.ts
 */

import './tier1_feature_coverage.test.js';
import './tier2_boundary_corner.test.js';
import './tier3_cross_feature.test.js';
import './tier4_real_world.test.js';
import './keyword_engine.test.js';
import './static_integrity.test.ts';
