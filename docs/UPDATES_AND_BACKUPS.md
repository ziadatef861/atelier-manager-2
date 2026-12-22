# Updates and backups

V1 is protected by a verified source/installer/profile backup; see V1_BACKUP_REPORT.md. No update or migration targets v1.

The 2.0 desktop uses encrypted full vault backups, including DB and photo ciphertext plus checksums, and retains the latest 90 daily backup filenames. Manual backups and same-key restore are wired into existing dialogs. Restore validates checksum, SQLite integrity and tenant before swapping vault directories. Rollback files are retained. Portable recovery on a different Windows machine still needs an exported recovery envelope and guided unlock UI; do not rely on this build as the sole backup system.

Update primitives verify signed manifests and installer SHA-256, require admin approval, order verified backup before installation, refuse newer schemas and invoke restore after failed migration/health checks. These helpers are tested. The release feed, signed updater UI, installer launch, a full installer rollback orchestrator is not integrated. Startup migrations now run in memory, validate integrity and tenant identity, and only then atomically replace the encrypted snapshot. Failures close the memory database while preserving the previous encrypted file and display guidance to reinstall the previous installer. No automatic or silent update installation is enabled.

Daily backups occur while the application is running. Local vault snapshots currently require sufficient free memory/disk for a complete database and backup. Representative-size performance and fault-injection testing are still required.
