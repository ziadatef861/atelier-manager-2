# Offline licensing tools

License format: license_id, shop_id, shop_name, max_devices=2, issued_at and edition=lifetime. No expiry is present. Ed25519 canonical-JSON signatures are verified with config/issuer-public.pem. The issuer key is never packaged.

Run npm run build, then use tools/license-issuer/issuer.ps1 to issue a license with the current Windows DPAPI-protected issuer identity. Example:

```powershell
./tools/license-issuer/issuer.ps1 -Mode issue -OutputFile C:/Licenses/shop.at2license -ShopId <UUID> -ShopName "Shop name"
```

The standalone built CLI also supports keygen (private path must be outside the repository), issue and notice. Notice kinds are replace-device, revoke-device and reset-admin. Output files are never overwritten. A separate developer can generate their own passphrase-encrypted key, replace the public key and rebuild. Do not discard the issuer private key: existing licenses depend on it.

The desktop's first launch requests a signed license file. Data keys are generated separately and are never derived from license contents. A registry primitive refuses a third active device and verifies signed notices. HOWEVER, distributed device binding, replacement-slot enforcement, reconnect revocation delivery and the signed reset-code UI are not yet integrated. Do not describe these as shipping features. Existing-profile licenses are now reverified at startup: invalid signatures allow authenticated read-only access, report export and backups. An administrator can replace the license in Settings; wrong-shop replacements are rejected and existing data keys stay unchanged. This flow passed the Electron smoke test. Device revocation notices are not yet connected to this state.

Policy proposal, not an automated rule: revoke only an owner-reported lost/stolen device, confirmed license abuse or a documented owner-authorized replacement. Never revoke to hide shop records. A completed implementation must preserve read/export/backup and accept a replacement license for the same shop without changing encryption keys.

Admin recovery-key verification retains v1's local reset path. The encryption recovery helper is tested separately; guided recovery of a profile whose DPAPI protection is unavailable remains outstanding.
