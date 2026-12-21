const express = require('express');
const router = express.Router();
const oracledb = require('oracledb');

const { getConnection } = require('../config/db');
const { verifyToken, allowRoles } = require('../middleware/authMiddleware');

router.use(verifyToken);

// GET ALL STATIONS
router.get('/', async (req, res) => {
    let connection;

    try {
        connection = await getConnection();

        const result = await connection.execute(
            `SELECT STATION_ID, STATION_NAME, LOCATION, CITY
             FROM STATION
             ORDER BY STATION_ID`,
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


// ADD STATION - ADMIN ONLY
router.post('/', allowRoles('ADMIN'), async (req, res) => {
    let connection;

    try {
        const {
            station_id,
            station_name,
            location,
            city
        } = req.body;

        const stationId = Number(station_id);

        if (
            !Number.isSafeInteger(stationId) ||
            stationId <= 0 ||
            !station_name?.trim() ||
            !location?.trim() ||
            !city?.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: 'Enter a valid station ID, name, location and city.'
            });
        }

        connection = await getConnection();

        await connection.execute(
            `INSERT INTO STATION
             (STATION_ID, STATION_NAME, LOCATION, CITY)
             VALUES (:id, :name, :location, :city)`,
            {
                id: stationId,
                name: station_name.trim(),
                location: location.trim(),
                city: city.trim()
            },
            { autoCommit: true }
        );

        res.status(201).json({
            success: true,
            message: 'Station added successfully.'
        });

    } catch (error) {
        console.error('Add station:', error);

        if (error.errorNum === 1) {
            return res.status(409).json({
                success: false,
                message: 'This station ID already exists.'
            });
        }

        res.status(500).json({
            success: false,
            message: 'Unable to add station.'
        });

    } finally {
        if (connection) await connection.close();
    }
});


// UPDATE STATION - ADMIN ONLY
router.put('/:id', allowRoles('ADMIN'), async (req, res) => {
    let connection;

    try {
        const id = Number(req.params.id);

        const {
            station_name,
            location,
            city
        } = req.body;

        if (
            !Number.isSafeInteger(id) ||
            id <= 0 ||
            !station_name?.trim() ||
            !location?.trim() ||
            !city?.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: 'Enter valid station details.'
            });
        }

        connection = await getConnection();

        const result = await connection.execute(
            `UPDATE STATION
             SET STATION_NAME = :name,
                 LOCATION = :location,
                 CITY = :city
             WHERE STATION_ID = :id`,
            {
                id,
                name: station_name.trim(),
                location: location.trim(),
                city: city.trim()
            },
            { autoCommit: true }
        );

        if (!result.rowsAffected) {
            return res.status(404).json({
                success: false,
                message: 'Station not found.'
            });
        }

        res.json({
            success: true,
            message: 'Station updated successfully.'
        });

    } catch (error) {
        console.error('Update station:', error);

        res.status(500).json({
            success: false,
            message: 'Unable to update station.'
        });

    } finally {
        if (connection) await connection.close();
    }
});


// DELETE STATION - ADMIN ONLY
router.delete('/:id', allowRoles('ADMIN'), async (req, res) => {
    let connection;

    try {
        const id = Number(req.params.id);

        if (!Number.isSafeInteger(id) || id <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Invalid station ID.'
            });
        }

        connection = await getConnection();

        const result = await connection.execute(
            `DELETE FROM STATION WHERE STATION_ID = :id`,
            { id },
            { autoCommit: true }
        );

        if (!result.rowsAffected) {
            return res.status(404).json({
                success: false,
                message: 'Station not found.'
            });
        }

        res.json({
            success: true,
            message: 'Station deleted successfully.'
        });

    } catch (error) {
        console.error('Delete station:', error);

        if (error.errorNum === 2292) {
            return res.status(409).json({
                success: false,
                message: 'This station has reservations and cannot be deleted.'
            });
        }

        res.status(500).json({
            success: false,
            message: 'Unable to delete station.'
        });

    } finally {
        if (connection) await connection.close();
    }
});

module.exports = router;