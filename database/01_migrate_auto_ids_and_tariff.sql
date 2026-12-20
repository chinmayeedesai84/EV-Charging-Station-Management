-- Grove Charge / EV Charging Station Management
-- Run this script while connected as the schema owner in Oracle SQL Developer.
-- Back up the schema before running. Existing sample data is preserved.

SET SERVEROUTPUT ON;

-- APP_USER is required by the existing JWT login/registration backend.
-- Create it only when it does not already exist.
BEGIN
  EXECUTE IMMEDIATE q'[
    CREATE TABLE APP_USER (
      USER_ID NUMBER PRIMARY KEY,
      CUSTOMER_ID NUMBER,
      EMAIL VARCHAR2(100) NOT NULL UNIQUE,
      PASSWORD_HASH VARCHAR2(255) NOT NULL,
      ROLE VARCHAR2(20) NOT NULL,
      CONSTRAINT FK_APP_USER_CUSTOMER FOREIGN KEY (CUSTOMER_ID) REFERENCES CUSTOMER(CUSTOMER_ID),
      CONSTRAINT CK_APP_USER_ROLE CHECK (ROLE IN ('ADMIN','MEMBER'))
    )
  ]';
  DBMS_OUTPUT.PUT_LINE('APP_USER table created.');
EXCEPTION
  WHEN OTHERS THEN
    IF SQLCODE = -955 THEN
      DBMS_OUTPUT.PUT_LINE('APP_USER already exists; left unchanged.');
    ELSE RAISE;
    END IF;
END;
/

-- Add the station tariff used by payment calculation.
BEGIN
  EXECUTE IMMEDIATE 'ALTER TABLE STATION ADD (TARIFF_PER_KWH NUMBER(10,2) DEFAULT 18 NOT NULL)';
  DBMS_OUTPUT.PUT_LINE('TARIFF_PER_KWH added to STATION.');
EXCEPTION
  WHEN OTHERS THEN
    IF SQLCODE = -1430 THEN
      DBMS_OUTPUT.PUT_LINE('TARIFF_PER_KWH already exists; left unchanged.');
    ELSE RAISE;
    END IF;
END;
/

UPDATE STATION SET TARIFF_PER_KWH = 18 WHERE TARIFF_PER_KWH IS NULL;
COMMIT;

-- Create missing sequences at MAX(primary key)+1. Existing sequences are preserved.
DECLARE
  PROCEDURE create_seq_if_missing(p_seq VARCHAR2, p_table VARCHAR2, p_col VARCHAR2) IS
    v_start NUMBER;
  BEGIN
    EXECUTE IMMEDIATE 'SELECT NVL(MAX(' || p_col || '),0)+1 FROM ' || p_table INTO v_start;
    EXECUTE IMMEDIATE 'CREATE SEQUENCE ' || p_seq || ' START WITH ' || v_start || ' INCREMENT BY 1 NOCACHE NOCYCLE';
    DBMS_OUTPUT.PUT_LINE(p_seq || ' created starting at ' || v_start);
  EXCEPTION
    WHEN OTHERS THEN
      IF SQLCODE = -955 THEN
        DBMS_OUTPUT.PUT_LINE(p_seq || ' already exists; left unchanged.');
      ELSE RAISE;
      END IF;
  END;
BEGIN
  PROCEDURE sync_seq(p_seq VARCHAR2, p_table VARCHAR2, p_col VARCHAR2) IS
    v_max NUMBER;
    v_next NUMBER;
    v_jump NUMBER;
  BEGIN
    EXECUTE IMMEDIATE 'SELECT NVL(MAX(' || p_col || '),0) FROM ' || p_table INTO v_max;
    EXECUTE IMMEDIATE 'SELECT ' || p_seq || '.NEXTVAL FROM DUAL' INTO v_next;
    IF v_next <= v_max THEN
      v_jump := v_max + 1 - v_next;
      EXECUTE IMMEDIATE 'ALTER SEQUENCE ' || p_seq || ' INCREMENT BY ' || v_jump;
      EXECUTE IMMEDIATE 'SELECT ' || p_seq || '.NEXTVAL FROM DUAL' INTO v_next;
      EXECUTE IMMEDIATE 'ALTER SEQUENCE ' || p_seq || ' INCREMENT BY 1';
    END IF;
    DBMS_OUTPUT.PUT_LINE(p_seq || ' next available value is above existing IDs.');
  END;
BEGIN
  create_seq_if_missing('CUSTOMER_SEQ', 'CUSTOMER', 'CUSTOMER_ID');
  create_seq_if_missing('APP_USER_SEQ', 'APP_USER', 'USER_ID');
  create_seq_if_missing('VEHICLE_SEQ', 'VEHICLE', 'VEHICLE_ID');
  create_seq_if_missing('STATION_SEQ', 'STATION', 'STATION_ID');
  create_seq_if_missing('RESERVATION_SEQ', 'RESERVATION', 'RESERVATION_ID');
  create_seq_if_missing('SESSION_SEQ', 'CHARGING_SESSION', 'SESSION_ID');
  create_seq_if_missing('PAYMENT_SEQ', 'PAYMENT', 'PAYMENT_ID');
  sync_seq('CUSTOMER_SEQ', 'CUSTOMER', 'CUSTOMER_ID');
  sync_seq('APP_USER_SEQ', 'APP_USER', 'USER_ID');
  sync_seq('VEHICLE_SEQ', 'VEHICLE', 'VEHICLE_ID');
  sync_seq('STATION_SEQ', 'STATION', 'STATION_ID');
  sync_seq('RESERVATION_SEQ', 'RESERVATION', 'RESERVATION_ID');
  sync_seq('SESSION_SEQ', 'CHARGING_SESSION', 'SESSION_ID');
  sync_seq('PAYMENT_SEQ', 'PAYMENT', 'PAYMENT_ID');
END;
/

-- Helpful indexes for common ownership and availability lookups.
BEGIN
  EXECUTE IMMEDIATE 'CREATE INDEX IX_VEHICLE_CUSTOMER ON VEHICLE(CUSTOMER_ID)';
EXCEPTION WHEN OTHERS THEN IF SQLCODE != -955 THEN RAISE; END IF;
END;
/
BEGIN
  EXECUTE IMMEDIATE 'CREATE INDEX IX_RES_STATION_DATE ON RESERVATION(STATION_ID, RESERVATION_DATE)';
EXCEPTION WHEN OTHERS THEN IF SQLCODE != -955 THEN RAISE; END IF;
END;
/
BEGIN
  EXECUTE IMMEDIATE 'CREATE INDEX IX_RES_CUSTOMER ON RESERVATION(CUSTOMER_ID)';
EXCEPTION WHEN OTHERS THEN IF SQLCODE != -955 THEN RAISE; END IF;
END;
/


-- Enforce one active reservation per station at an exact date/time slot.
-- Cancelled reservations are excluded, so a released slot can be booked again.
BEGIN
  EXECUTE IMMEDIATE q'[
    CREATE UNIQUE INDEX UX_RES_ACTIVE_SLOT ON RESERVATION (
      CASE WHEN UPPER(RESERVATION_STATUS) NOT IN ('CANCELLED','CANCELED') THEN STATION_ID END,
      CASE WHEN UPPER(RESERVATION_STATUS) NOT IN ('CANCELLED','CANCELED') THEN RESERVATION_DATE END
    )
  ]';
EXCEPTION WHEN OTHERS THEN
  IF SQLCODE = -955 THEN
    DBMS_OUTPUT.PUT_LINE('UX_RES_ACTIVE_SLOT already exists.');
  ELSIF SQLCODE = -1 THEN
    DBMS_OUTPUT.PUT_LINE('Cannot create unique slot index: existing duplicate active reservations must be resolved first.');
  ELSE RAISE;
  END IF;
END;
/

-- Confirm schema objects and sequences after the migration.
SELECT TABLE_NAME FROM USER_TABLES ORDER BY TABLE_NAME;
SELECT SEQUENCE_NAME FROM USER_SEQUENCES ORDER BY SEQUENCE_NAME;
SELECT COLUMN_NAME, DATA_TYPE, DATA_LENGTH, DATA_PRECISION, DATA_SCALE
FROM USER_TAB_COLUMNS WHERE TABLE_NAME='STATION' ORDER BY COLUMN_ID;
