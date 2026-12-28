# Lightweight classifier evaluation

## Independent validation

The deployed review function evaluates the sign of a trained linear logit. This is equivalent to a logistic probability threshold of 0.5. The training script verifies the eight published coefficients. The model is genuinely trained, but the manual cue is advisory. On independent HTTPS examples, recall was 0.438% for PhishDataset and 0.185% for PhiUSIIL. The latter produced 11 false positives and 89.22% precision. The combined warning and review decisions had the same counts as the model. The [full results](INTEGRATION_TEST_RESULTS.md) document why automatic decisions remain gated.

## 28 December 2026 correction

The earlier benchmark compared the model to a score cutoff of 21. The updated benchmark calls the actual warning decision, which requires corroboration at the default threshold of 41 or a list match. On the same 24 synthetic cases, the warning policy alone recorded 3 true positives, 12 true negatives, zero false positives and 9 misses. The manual review cue combined with the policy recorded 9 true positives, 11 true negatives, one false positive and 3 misses.

| Decision | Accuracy | Precision | Recall | F1 | Median per URL | p95 per URL |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Warning policy | 62.5% | 100% | 25% | 40% | 0.00668 ms | 0.01195 ms |
| Local model | 83.33% | 90% | 75% | 81.82% | 0.00632 ms | 0.00812 ms |
| Combined review | 83.33% | 90% | 75% | 81.82% | 0.01378 ms | 0.01918 ms |

The model now provides a manual review cue in the popup. Trusted sites suppress the cue. The warning policy and blocking rules remain independent. The benchmark verifies the exact shipped coefficients. These measurements cover synthetic fixtures only. Independent field evaluation remains open.

## Earlier experiment

A local logistic regression experiment used seven binary URL features and an intercept. Training used 20 constructed cases, validation used 10 and testing used 24. The script checks for repeated canonical hostnames across all partitions. No live service, GPU or paid dataset was used. The case families share some patterns, so the experiment measures fixture behavior only.

The model used 150 gradient passes with a learning rate of 0.08 and a regularization term of 0.01. Validation selected a 0.5 threshold. Eight double-precision weights occupied 64 bytes. This excludes the feature extractor and inference code.

On the test set, the model and the rules both produced 9 true positives, 11 true negatives, 1 false positive and 3 false negatives. Both measured 83.33% accuracy, 90% precision, 75% recall, 81.82% F1, 8.33% false-positive rate and 25% false-negative rate. The model took 0.00310 ms median and 0.00351 ms p95 per URL including feature extraction. These are batched microbenchmarks.

**Decision** Keep the rule-based classifier. The model did not improve detection and adds an additional maintenance surface. The experiment is confined to [the benchmark script](scripts/site-benchmark.ts). It is excluded from the extension package.
