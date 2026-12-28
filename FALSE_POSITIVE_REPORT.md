# False-positive and false-negative review

The held-out URL experiment contains 12 benign and 12 suspicious synthetic cases. Phase 11 flagged three benign cases. Phase 12 classified one benign case at Moderate or higher, a false-positive rate of 8.33% compared with 25% in the baseline. The missed suspicious cases fell from eight to three, a false-negative rate of 25% compared with 66.67%.

The new false positive was a fictional apple-pie domain. A brand token can have an unrelated meaning. The old baseline flagged two HTTP pages and a legitimate international hostname. Those indicators still carry points but alone fall below the moderate band. No live malicious sites were visited.

The misses were a generic billing domain, an HTTP account page and a portal with an encoded path. The URL alone provides little context for the first two. The encoded separator adds 12 points. Form destinations, pressure messages and other evidence can change the full page result. The experiment did not measure that effect.

The user can add an exact hostname exception, adjust the warning threshold or save a false-positive report locally. An exception exempts the hostname from blocking and discounts hostname evidence. Other warnings remain visible. Reports contain no URL or field value. Repeated matching summaries within one minute are deduplicated.

The sample was designed around specific failure modes. It is too small and selective to infer production error rates. The next evaluation needs independently labeled legitimate and malicious pages, multilingual content and time-separated samples.
