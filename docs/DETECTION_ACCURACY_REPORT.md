# Detection accuracy

Results count category matches per synthetic fixture. An extra category is a false positive, a missed expected category is a false negative, and unassigned categories count toward true negatives. Category errors can occur even when a string is correctly masked. Benchmarks use invented values, documentation domains and inert specimen text, with local execution only.

| Evaluation set | Fixtures | TP | FP | FN | TN | Precision | Recall | F1 | FPR | FNR |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Existing data and credential corpus | 59 | 43 | 1 | 5 | 1426 | 97.73% | 89.58% | 93.48% | 0.07% | 10.42% |
| Existing instruction corpus | 27 | 14 | 1 | 2 | 172 | 93.33% | 87.50% | 90.32% | 0.58% | 12.50% |
| New Phase 10 set, data labels | 18 | 7 | 1 | 2 | 440 | 87.50% | 77.78% | 82.35% | 0.23% | 22.22% |
| New Phase 10 set, instruction labels | 18 | 3 | 0 | 1 | 122 | 100% | 75.00% | 85.71% | 0% | 25.00% |

The 18 new cases cover credentials, personal and financial data, fake key material, database URIs, instruction risks, Unicode changes, benign conversation, programming examples and false-positive edge cases. The initial run found a false Aadhaar hit in a UUID suffix. Its regression was fixed, so the final new-set score includes one case used during tuning. The initial new-set data precision, recall and F1 were each 77.78%. Existing corpus scores were identical before and after.

A Bearer header was protected as an access token instead of the expected authorization category. An unlabeled simulated password and an indirect instruction were missed. The 450 timed held-out scans measured 0.523 ms median and 1.377 ms p95. These small synthetic datasets cannot establish detection rates for real workloads.

Run `npm run benchmark` and `npm run benchmark:quality` to reproduce the reports.
