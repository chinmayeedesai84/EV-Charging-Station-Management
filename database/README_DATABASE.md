# Oracle database setup

1. Open Oracle SQL Developer and connect as the schema owner that contains CUSTOMER, VEHICLE, STATION, RESERVATION, CHARGING_SESSION and PAYMENT.
2. Back up the schema first.
3. Run `01_migrate_auto_ids_and_tariff.sql` as a script (F5), not as a single statement.
4. The script creates APP_USER only if it is missing, adds STATION.TARIFF_PER_KWH (default 18) if missing, and creates missing sequences at MAX(ID)+1. It does not drop or recreate existing tables or sequences.
5. The migration checks existing sequence values against the maximum IDs and advances any sequence that would otherwise generate a duplicate. Oracle sequences can have gaps; that is expected.
6. Existing APP_USER records and passwords are not changed. If APP_USER is newly created, create an admin record using a bcrypt hash; never store a plain-text password.

## Reservation date/time

The existing `RESERVATION_DATE` Oracle DATE column stores both date and time. The API now writes it using `YYYY-MM-DD"T"HH24:MI`. No extra reservation-time column is required. The reservation form offers one-hour start-time slots (on the hour); the selected start time is stored in this DATE column.

## Tariff

Set an appropriate per-kWh tariff for each station after migration, for example:

```sql
UPDATE STATION SET TARIFF_PER_KWH = 18 WHERE STATION_ID = 101;
COMMIT;
```

Use your actual tariff values; 18 is only the migration default, not a recommendation.
