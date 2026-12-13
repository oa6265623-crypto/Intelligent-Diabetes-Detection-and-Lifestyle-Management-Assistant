#!/usr/bin/env tsx
/**
 * Reproducible Multi-Cohort Real Clinical Lab GBDT Training & Audit Script
 *
 * Automatically discovers all compatible clinical CSV datasets in `data/`,
 * deduplicates, runs strict zero-leakage stratified split + fit-only median imputation,
 * performs validation-gated feature engineering & hyperparameter tuning,
 * saves `data/trained_model.json`, and prints full overall + per-source test evaluation.
 */

import {
  loadClinicalDatasetsFromDataDir,
  trainGradientBoostedModel
} from '../server/mlTrainer';

function main() {
  const { records, datasetSources } = loadClinicalDatasetsFromDataDir();
  console.log('Loaded real clinical CSV sources from data/:');
  for (const s of datasetSources) {
    console.log(`  - ${s.file}: ${s.rows} rows (${s.name})`);
  }
  console.log(`Total raw rows loaded: ${records.length}\n`);

  const start = Date.now();
  const { artifact, skippedRows, duplicatesRemoved } = trainGradientBoostedModel({
    records,
    datasetName:
      'Multi-Cohort Real Clinical Lab Fusion (CDC NHANES 2011-2023 [5 Cycles] + Iraqi Medical City Hospital)',
    datasetSourceUrl: 'https://wwwn.cdc.gov/nchs/nhanes/default.aspx',
    datasetSources,
    testSplitRatio: 0.2,
    tuneHyperparameters: true,
    enableFeatureEngineering: true,
    saveToDisk: true
  });
  const elapsedSec = ((Date.now() - start) / 1000).toFixed(2);

  console.log(`Training + Tuning completed in ${elapsedSec}s`);
  console.log(`Skipped rows: ${skippedRows} | Duplicates removed: ${duplicatesRemoved}`);
  console.log('\n=== FEATURE ENGINEERING (VALIDATION) ===');
  console.log(JSON.stringify(artifact.featureEngineeringSummary, null, 2));

  console.log('\n=== BEST TUNED HYPERPARAMETERS (VALIDATION) ===');
  console.log(JSON.stringify(artifact.tuningSummary, null, 2));
  console.log('Selected Features:', artifact.featureNames);
  console.log('Feature Medians (Fit-Only):', artifact.featureMedians);
  console.log('Feature Importances:', artifact.featureImportances);

  console.log('\n=== HELD-OUT 20% TEST SET METRICS (OVERALL) ===');
  const { perSource, ...overall } = artifact.metrics;
  console.log(JSON.stringify(overall, null, 2));

  console.log('\n=== PER-SOURCE HELD-OUT TEST METRICS ===');
  console.log(JSON.stringify(perSource, null, 2));
}

main();
