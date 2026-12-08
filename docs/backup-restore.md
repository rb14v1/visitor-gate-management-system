# Database Backup & Restore Procedure

Applies to the GateFlow database `visitor_gate_db` hosted on Azure Cosmos DB for
MongoDB account `cosmosmongo-visitorgateman12-63981` (defined in `infra/main.tf`).

## Backup configuration

| Setting | Value |
| :--- | :--- |
| Backup mode | Continuous (automated, no schedule to manage) |
| Point-in-time recovery | Enabled (any second within the retention window) |
| Retention | 30 days (`Continuous30Days` tier) |
| Storage location | Every account region: primary `location` + `paired_location` (separate region) |
| Protection | `prevent_destroy` on the account in Terraform |

Changes to the backup policy must be made in `infra/main.tf` and applied through
Terraform — do not change them in the portal.

## Restore procedure (point-in-time)

Continuous-mode restores always create a **new** account; the source account is
never overwritten.

1. Pick the restore timestamp (UTC, ISO-8601) — just before the incident.
2. Find the restorable account instance ID:
   ```bash
   az cosmosdb restorable-database-account list \
     --account-name cosmosmongo-visitorgateman12-63981 \
     --query "[].{id:name, location:location, created:creationTime}" -o table
   ```
3. (Optional) Confirm the database/collections existed at that time:
   ```bash
   az cosmosdb mongodb restorable-database list \
     --instance-id <instance-id> --location <region>
   ```
4. Restore into a new account (in the primary or paired region):
   ```bash
   az cosmosdb restore \
     --resource-group <resource-group> \
     --account-name cosmosmongo-visitorgateman12-63981 \
     --target-database-account-name cosmosmongo-visitorgateman12-restore \
     --restore-timestamp <YYYY-MM-DDTHH:MM:SSZ> \
     --location <region> \
     --databases-to-restore name=visitor_gate_db collections=users visitors gate_passes gate_logs
   ```
5. Validate the restored data (document counts for `users`, `visitors`,
   `gate_passes`, `gate_logs`; spot-check recent gate logs).
6. Cut over: update the `MONGODB_URI` secret (Key Vault) to the restored
   account's connection string and restart the backend.
7. Re-apply backup settings / import the restored account into Terraform if it
   becomes the new primary, then decommission the old account.

## Restore test log

A restore test must be completed and recorded **before go-live**, and repeated
at least annually.

| Date (UTC) | Performed by | Restore timestamp used | Target account | Result / notes |
| :--- | :--- | :--- | :--- | :--- |
| _pending — pre-go-live test_ | | | | |
