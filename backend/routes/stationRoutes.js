const express = require('express');
const router = express.Router();
const oracledb = require('oracledb');
const { getConnection } = require('../config/db');
const { verifyToken, allowRoles } = require('../middleware/authMiddleware');

router.get('/', verifyToken, async (req, res) => {
    let connection;

    try {
        connection = await getConnection();

        const result = await connection.execute(
            `SELECT STATION_ID, STATION_NAME, LOCATION, CITY
             FROM STATION
             ORDER BY CITY, STATION_NAME`,
            {},
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );

        res.json({
            success: true,
            stations: result.rows
        });

    } catch (error) {
        console.error('Fetch stations:', error);

        res.status(500).json({
            success: false,
            message: 'Unable to fetch stations.'
        });

    } finally {
        if (connection) await connection.close();
    }
});

router.post('/', verifyToken, allowRoles('ADMIN'), async (req, res) => {
  let connection;
  try {
    const { station_name, location, city, tariff_per_kwh } = req.body;
    const tariff = Number(tariff_per_kwh);
    if (!station_name?.trim() || !location?.trim() || !city?.trim() || !Number.isFinite(tariff) || tariff <= 0) {
      return res.status(400).json({ success: false, message: 'Station name, location, city and a positive tariff are required.' });
    }
    connection = await getConnection();
    await connection.execute(
      `INSERT INTO STATION (STATION_ID, STATION_NAME, LOCATION, CITY, TARIFF_PER_KWH)
       VALUES (STATION_SEQ.NEXTVAL, :name, :location, :city, :tariff)`,
      { name: station_name.trim(), location: location.trim(), city: city.trim(), tariff },
      { autoCommit: true }
    );
    res.status(201).json({ success: true, message: 'Station added successfully.' });
  } catch (error) {
    console.error('Add station:', error);
    res.status(500).json({ success: false, message: 'Unable to add station.' });
  } finally { if (connection) await connection.close(); }
});

router.put('/:id', verifyToken, allowRoles('ADMIN'), async (req, res) => {
  let connection;
  try {
    const id = Number(req.params.id);
    const { station_name, location, city, tariff_per_kwh } = req.body;
    const tariff = Number(tariff_per_kwh);
    if (!Number.isInteger(id) || !station_name?.trim() || !location?.trim() || !city?.trim() || !Number.isFinite(tariff) || tariff <= 0) {
      return res.status(400).json({ success: false, message: 'Enter valid station details and a positive tariff.' });
    }
    connection = await getConnection();
    const result = await connection.execute(
      `UPDATE STATION SET STATION_NAME=:name, LOCATION=:location, CITY=:city, TARIFF_PER_KWH=:tariff WHERE STATION_ID=:id`,
      { id, name: station_name.trim(), location: location.trim(), city: city.trim(), tariff }, { autoCommit: true }
    );
    if (!result.rowsAffected) return res.status(404).json({ success: false, message: 'Station not found.' });
    res.json({ success: true, message: 'Station updated successfully.' });
  } catch (error) {
    console.error('Update station:', error);
    res.status(500).json({ success: false, message: 'Unable to update station.' });
  } finally { if (connection) await connection.close(); }
});

router.delete('/:id', verifyToken, allowRoles('ADMIN'), async (req, res) => {
  let connection;
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ success: false, message: 'Invalid station ID.' });
    connection = await getConnection();
    const result = await connection.execute('DELETE FROM STATION WHERE STATION_ID=:id', { id }, { autoCommit: true });
    if (!result.rowsAffected) return res.status(404).json({ success: false, message: 'Station not found.' });
    res.json({ success: true, message: 'Station deleted successfully.' });
  } catch (error) {
    console.error('Delete station:', error);
    if (error.errorNum === 2292) return res.status(409).json({ success: false, message: 'This station has reservations and cannot be deleted.' });
    res.status(500).json({ success: false, message: 'Unable to delete station.' });
  } finally { if (connection) await connection.close(); }
});
module.exports = router;
