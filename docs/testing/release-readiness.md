# Release decision

**READY WITH DOCUMENTED LIMITATIONS**

Phase 10C is complete for the available background environment. This
classification is limited to the tested system. Release sign-off for
physical input, display behavior and protected sessions remains open.
No Phase 10D work or Debian packaging was started.

| Criterion | Outcome and evidence |
|---|---|
| Critical and high defects | C01 and C02 corrected, with disposable regression cases. No known unresolved critical or high issue in the tested paths. |
| Shell and interaction stability | No reproduced KANT-attributable Shell crash, freeze or stuck grab. Immediate teardown diagnostics also reproduced with KANT disabled. |
| Layout and folder safety | 10,000 operations, verifier restart, corrupt data, backup protection, simulated writer faults and native drag rollback tested. No loss in corrected cases. |
| Persistence and resets | 129 configurable keys, GTK controls, separate process reload, recovery, default reset and preserved layouts. The two stores do not offer a single atomic transaction. |
| Lifecycle | 50 re-enables plus six interrupted states, registration and cleanup checks. Simulated session notifications do not establish physical lock or resume safety. |
| Memory and performance | No confirmed sustained leak or material performance regression in matched headless runs. Closed retention after heavy use and foreground frame delivery still require attention. No hardware GPU percentage available. |
| Automated coverage | 20 final passing background cases, none skipped or left failing. Initial failed tests and intentional error injection are documented. |
| Packaging inputs | [38 runtime files](runtime-inventory.md), strict schema compilation, desktop entry, SVG, GJS and script syntax checked. No runtime dependencies or permanent services added. No Debian installer measured. |
| Manual coverage | [Eight pending foreground groups](foreground-validation.md). F7 and F8 need a separately authorized test environment. |

The [test results](test-results.md) record the scope of the measurements.
The [defect log](bug-fix-report.md) retains both low-severity diagnostic
limitations. The staged tree is for inspection only. Its CLI selects the
calling session. Use the checkout CLI for development.
