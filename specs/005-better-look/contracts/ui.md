# UI Contract: A Better-Looking Base

| Surface | Contract |
|---|---|
| Sidebar | New project · Base (Home, Search, Projects, Templates, Connectors, Automations, Settings ▸, Profile) · Admin ▸ (admin in Admin mode) · SDK footer as shipped |
| Settings ▸ | Platform, Members' credit limits, Base's agent, Audit log → `/settings/<section>`; current one `aria-current="page"` |
| Settings page | header + the section's panel; no tab strip, no second menu |
| Top bar | toggle · `<platform> › <page>` (or project name, ellipsed) · mode switch · credits · bell · avatar |
| Page header | gradient tile 40 px · title ≥ 20 px · description |
| Primary button | `#2563EB → #0058cc`, white text ≥ 4.5:1 |
| Template card | cover band (its gradient + icon) · name · summary |
| Skeleton row | the row's height; title and detail lines |
