# UI architecture

App.tsx handles hash navigation and shared preferences. The dashboard lazy-loads InspectionPanel. The popup uses the same inspector and sends validated group changes to the background worker. Inspection input and output stay in memory.

Overview and AuditPanel use a bounded local history read on mount and focus. AuditModel filters by date, provider, overall risk and text. The table shows 12 rows per page. Overview counts canceled DOM events, which cannot establish provider receipt.

Settings requests optional access before checking a selected Render origin. The worker validates the endpoint and limits response size and duration. Only health and ruleset metadata are requested.
