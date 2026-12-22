# Offline support: lost password and recovery key

Passwords cannot be read back. The normal Windows profile database is `%APPDATA%\Atelier Manager\atelier.sqlite`. `users.password_hash` and `users.recovery_hash` contain salted scrypt hashes, not the original secrets. There is no master password.

If a worker forgets their password, the admin can set a new one in Settings. If the admin still has the recovery key, use the app's normal recovery screen.

For a shop owner who has lost both, the maintainer can use this support utility with the owner's authorization and access to their local database:

1. Exit Atelier Manager completely using its tray menu, including any development Electron sessions. Do not uninstall: uninstalling deletes local shop data.
2. On the support computer, use this project with Node.js and its installed dependencies. Open PowerShell in the project folder.
3. Run `npm run support:recover -- "C:\Users\SHOP_USER\AppData\Roaming\Atelier Manager\atelier.sqlite"`, replacing the path with the actual shop database path. For the current Windows user, use `npm run support:recover -- "$env:APPDATA\Atelier Manager\atelier.sqlite"`.
4. Type `RESET`, then enter and repeat a new password (8–128 characters). Password input is hidden and is never passed on the command line.
5. Save the newly displayed recovery key securely. The old key and password stop working. Open the app and log in as Administrator with the new password.

The utility creates a mandatory consistent `.before-support-reset-...sqlite` safety snapshot beside the database before changing credentials. Keep this snapshot private: it contains shop records and old credential hashes. It clears admin login lockout and records the reset in audit history. Worker credentials and shop records remain unchanged. It does not modify photos.

This is a maintainer command-line utility, not a button in the installed application or a standalone executable. It supports schema versions 1–5 and refuses newer databases. It requires local file access; protect the shop's Windows account and backups accordingly. Anyone with unrestricted access to a local database can change it outside the app.

When transferring a shop for support, close the app first and copy the entire profile folder, including any SQLite WAL/SHM files and photos. Work on that offline copy and preserve the original. Never replace an active database. The process-name check is an extra safeguard; the operator must ensure the selected shop profile is closed, including renamed copies of the application.
