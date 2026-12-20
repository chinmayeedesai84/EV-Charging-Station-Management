const express = require('express');
const router = express.Router();
const oracledb = require('oracledb');
const { getConnection } = require('../config/db');
const { verifyToken, allowRoles } = require('../middleware/authMiddleware');
router.use(verifyToken);

router.get('/', async (req, res) => {
  let connection;
  try {
    connection = await getConnection();
    let sql = `SELECT CS.SESSION_ID, CS.RESERVATION_ID, R.CUSTOMER_ID, C.NAME AS CUSTOMER_NAME,
      V.VEHICLE_NUMBER, S.STATION_NAME, CS.START_TIME, CS.END_TIME, CS.ENERGY_CONSUMED,
      CS.SESSION_STATUS,
      CASE WHEN CS.END_TIME IS NOT NULL THEN ROUND((CAST(CS.END_TIME AS DATE)-CAST(CS.START_TIME AS DATE))*1440) ELSE NULL END AS DURATION_MINUTES
      FROM CHARGING_SESSION CS JOIN RESERVATION R ON R.RESERVATION_ID=CS.RESERVATION_ID
      JOIN CUSTOMER C ON C.CUSTOMER_ID=R.CUSTOMER_ID JOIN VEHICLE V ON V.VEHICLE_ID=R.VEHICLE_ID
      JOIN STATION S ON S.STATION_ID=R.STATION_ID`;
    const binds = {};
    if (req.user.role === 'MEMBER') { sql += ' WHERE R.CUSTOMER_ID=:customerId'; binds.customerId = req.user.customerId; }
    sql += ' ORDER BY CS.SESSION_ID DESC';
    const result = await connection.execute(sql, binds, { outFormat: oracledb.OUT_FORMAT_OBJECT });
    res.json({ success: true, sessions: result.rows });
  } catch (error) {
    console.error('Fetch sessions:', error);
    res.status(500).json({ success: false, message: 'Unable to fetch charging sessions.' });
  } finally { if (connection) await connection.close(); }
});

router.post('/', allowRoles('ADMIN'), async (req, res) => {
  let connection;
  try {
    const { reservation_id, start_time, end_time, energy_consumed, session_status } = req.body;
    const reservationId = Number(reservation_id);
    const energy = Number(energy_consumed ?? 0);
    if (!Number.isInteger(reservationId) || !start_time || !Number.isFinite(energy) || energy < 0 || !session_status) {
      return res.status(400).json({ success: false, message: 'Select a reservation and enter valid session details.' });
    }
    connection = await getConnection();
    const reservation = await connection.execute('SELECT RESERVATION_ID FROM RESERVATION WHERE RESERVATION_ID=:id', { id: reservationId });
    if (!reservation.rows.length) return res.status(400).json({ success: false, message: 'Selected reservation does not exist.' });
    const existing = await connection.execute('SELECT SESSION_ID FROM CHARGING_SESSION WHERE RESERVATION_ID=:id', { id: reservationId });
    if (existing.rows.length) return res.status(409).json({ success: false, message: 'A charging session already exists for this reservation.' });
    await connection.execute(
      `INSERT INTO CHARGING_SESSION (SESSION_ID, RESERVATION_ID, START_TIME, END_TIME, ENERGY_CONSUMED, SESSION_STATUS)
       VALUES (SESSION_SEQ.NEXTVAL, :reservationId,
       TO_TIMESTAMP(:startTime, 'YYYY-MM-DD"T"HH24:MI'),
       CASE WHEN :endTime IS NULL THEN NULL ELSE TO_TIMESTAMP(:endTime, 'YYYY-MM-DD"T"HH24:MI') END,
       :energy, :status)`,
      { reservationId, startTime: start_time, endTime: end_time || null, energy, status: session_status }, { autoCommit: true }
    );
    res.status(201).json({ success: true, message: 'Charging session created successfully.' });
  } catch (error) {
    console.error('Create session:', error);
    if (error.errorNum === 2291) return res.status(400).json({ success: false, message: 'Selected reservation is invalid.' });
    res.status(500).json({ success: false, message: 'Unable to create charging session.' });
  } finally { if (connection) await connection.close(); }
});

router.put('/:id', allowRoles('ADMIN'), async (req, res) => {
  let connection;
  try {
    const id = Number(req.params.id);
    const { reservation_id, start_time, end_time, energy_consumed, session_status } = req.body;
    const reservationId = Number(reservation_id), energy = Number(energy_consumed ?? 0);
    if (!Number.isInteger(id) || !Number.isInteger(reservationId) || !start_time || !Number.isFinite(energy) || energy < 0 || !session_status) {
      return res.status(400).json({ success: false, message: 'Enter valid session details.' });
    }
    connection = await getConnection();
    const result = await connection.execute(
      `UPDATE CHARGING_SESSION SET RESERVATION_ID=:reservationId,
       START_TIME=TO_TIMESTAMP(:startTime, 'YYYY-MM-DD"T"HH24:MI'),
       END_TIME=CASE WHEN :endTime IS NULL THEN NULL ELSE TO_TIMESTAMP(:endTime, 'YYYY-MM-DD"T"HH24:MI') END,
       ENERGY_CONSUMED=:energy, SESSION_STATUS=:status WHERE SESSION_ID=:id`,
      { id, reservationId, startTime: start_time, endTime: end_time || null, energy, status: session_status }, { autoCommit: true }
    );
    if (!result.rowsAffected) return res.status(404).json({ success: false, message: 'Session not found.' });
    res.json({ success: true, message: 'Charging session updated successfully.' });
  } catch (error) {
    console.error('Update session:', error);
    if (error.errorNum === 2291) return res.status(400).json({ success: false, message: 'Selected reservation is invalid.' });
    res.status(500).json({ success: false, message: 'Unable to update charging session.' });
  } finally { if (connection) await connection.close(); }
});

router.delete('/:id', allowRoles('ADMIN'), async (req, res) => {
  let connection;
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ success: false, message: 'Invalid session ID.' });
    connection = await getConnection();
    const result = await connection.execute('DELETE FROM CHARGING_SESSION WHERE SESSION_ID=:id', { id }, { autoCommit: true });
    if (!result.rowsAffected) return res.status(404).json({ success: false, message: 'Session not found.' });
    res.json({ success: true, message: 'Charging session deleted successfully.' });
  } catch (error) {
    console.error('Delete session:', error);
    if (error.errorNum === 2292) return res.status(409).json({ success: false, message: 'A payment exists for this session, so it cannot be deleted.' });
    res.status(500).json({ success: false, message: 'Unable to delete session.' });
  } finally { if (connection) await connection.close(); }
});
module.exports = router;
