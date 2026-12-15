# Contract: The Switch and Its Landing

## Profile menu → chooser

`UserProfileDropdown` (web-containers, as shipped) in `components/navbar/user-profile-button.tsx`:

| Prop | Value |
|---|---|
| `showOrganizationsLink` | `true` (everyone, members included — the SDK's default) |
| `onOrganizationsClick` | `() => openOrganizationChooser(tenantKey)` |
| `showTenantSwitcher` | admin **and** Admin mode (FR-007) |
| `authURL`, `tenantKey` | unchanged |

`openOrganizationChooser(tenantKey)` (`lib/iblai/platform-switch.ts`): writes the switch mark
(data-model.md), then `openTenantSwitcher({ authUrl: config.authUrl(), tenant: tenantKey, popup:
true })`. Outcomes are the SDK's: named tab (web), in place (desktop, blocked popup), message
`{ tenantSwitch: true, chooserUrl }` to the host (frame).

## Chooser → `/sso-login-complete?data=…`

`SsoLogin` stores the session, then calls Base's `resolveRedirectPath(path, data)`:

```text
resolveRedirectPath(path, data) =
  switchLanding(path, data, takeSwitchMark())   // path = saved redirect-to || ?redirect-path || default
```

`landing` follows the table in data-model.md and always returns a same-origin path (the existing
`safeRedirectPath` guard applies to every branch).

## After the landing

On mount the providers clear the `ibl_tenant_switching` cookie, call `refreshTenantSwitchLock()` and
`useTenantSwitchSync()`; the platform layout's `useFollowPlatformSwitch(tenantKey, busy, home)`
(iblai/base#323's hook) listens for other tabs, the project workspace handing it `busy`
(data-model.md, "Follow signal").

## Observable results (journeys)

| ID | Observable |
|---|---|
| SWITCH-01 | a popup opens at `<auth>/me?action=switch-tenant…&popup=1`; the page URL is unchanged |
| SWITCH-02/03 | `/sso-login-complete` with a mark → URL `/platform/<data.tenant>`, the top bar names that platform |
| SWITCH-05 | with `data.tenant = main` → "Base doesn’t build on this platform" |
| SWITCH-07 | without a mark → the existing `/start` behaviour |
| SWITCH-09/10 | idle second page in the context reaches `/platform/<tenant>` within 5 s and stays |
| SWITCH-11 | a busy second page stays, shows "You switched to … in another tab." and Go; follows once idle |
| SWITCH-12 | a same-platform token write leaves the second page where it was |
| SWITCH-13 | a held page's refused write shows its error line, nothing marked saved |
