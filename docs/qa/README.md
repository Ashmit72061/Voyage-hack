# VNORA browser evidence

The PNGs here are selected browser captures of the synthetic demo. Run `npm run e2e` with both local services running to regenerate the full set. `QA_DIR` can point at an alternate destination.

| Flow | Evidence |
| --- | --- |
| Public preview and HR overview | [Landing](landing.png), [dashboard](dashboard.png) |
| Workflow handoffs | [Open steps](workflows.png), [document verification](documents.png), [support desk](support.png), [Day 30 closure](completed.png) |
| Local inference (`--models`) | [Model comparison](models.png), [routed answer](routed.png) |
| Blocked cohort | [List](list.png), [grid](grid.png), [quick view](quick.png) |
| Identity and step evidence | [Profile](profile.png), [case](case.png) |
| Existing asset, scoped ticket and duplicate prevention | [Assistant](assistant.png), [replay](replay.png) |
| Protected human decisions | [Approval](approval.png), [stale review](stale.png) |
| Same case across roles | [New hire](employee.png), [manager](manager.png), [history](history.png) |
| Runtime policy and Day 7 extension | [Settings](settings.png), [dispatch paused](pause.png), [invalid manifest](invalid.png), [replay receipt](extension.png) |
| Run explorer | [Impact](impact.png) |
| Responsive examples | [Phone](layout/dashboard-360.png), [tablet](layout/profile-768.png), [laptop](layout/landing-1280.png), [enlarged text](layout/zoom-1280.png) |
| Additional screen sizes | [Mobile workflow](layout/workflows-360.png), [mobile support](layout/support-360.png), [tablet models](layout/models-768.png), [mobile case](layout/case-360.png), [mobile assistant](layout/assistant-360.png), [tablet team](layout/manager-768.png), [tablet settings](layout/settings-768.png), [320px preview](layout/landing-320.png) |

The browser tests separately exercise the preview, role switching, keyboard focus, permissions, an outage, failed document validation, delayed directory retrieval, launch deduplication, reset, stale approvals and trace persistence. The layout sweep uses touch emulation and reduced motion. The enlargement check doubles computed text sizes inside the dashboard content and injects a long synthetic name. It is a reflow check, not a complete accessibility audit.
