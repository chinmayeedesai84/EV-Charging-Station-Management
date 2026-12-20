const express = require('express');
const router = express.Router();
const oracledb = require('oracledb');

const { getConnection } = require('../config/db');
const { verifyToken } = require('../middleware/authMiddleware');

router.use(verifyToken);

const DATE_MASK = 'YYYY-MM-DD';
const TIME_MASK = 'YYYY-MM-DD"T"HH24:MI';

// Validate date
function validDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
    }

    const date = new Date(`${value}T00:00:00Z`);

    return !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value;
}

// Validate hourly start time
function validStartTime(value) {
    return typeof value === 'string' &&
        /^(?:[01]\d|2[0-3]):00$/.test(value);
}

// Calculate end time (one hour later)
function calculateEndTime(date, time) {
    const [year, month, day] = date.split('-').map(Number);
    const [hour] = time.split(':').map(Number);

    const start = new Date(Date.UTC(year, month - 1, day, hour));
    const end = new Date(start.getTime() + 60 * 60 * 1000);

    const endDate = end.toISOString().slice(0, 10);
    const endTime = end.toISOString().slice(11, 16);

    return {
        startDateTime: `${date}T${time}`,
        endDateTime: `${endDate}T${endTime}`
    };
}

// Check whether the selected station slot is available
async function ensureSlotAvailable(connection, stationId, startDateTime, endDateTime, excludeId = null) {
    let sql = `
        SELECT COUNT(*) AS TOTAL
        FROM RESERVATION
        WHERE STATION_ID = :stationId
        AND START_TIME < TO_DATE(:endDateTime, '${TIME_MASK}')
        AND END_TIME > TO_DATE(:startDateTime, '${TIME_MASK}')
        AND UPPER(RESERVATION_STATUS) NOT IN ('CANCELLED', 'CANCELED')
    `;

    const binds = {
        stationId,
        startDateTime,
        endDateTime
    };

    if (excludeId !== null) {
        sql += ' AND RESERVATION_ID <> :excludeId';
        binds.excludeId = excludeId;
    }

    const result = await connection.execute(
        sql,
        binds,
        { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );

    return Number(result.rows[0].TOTAL) === 0;
}


// GET reservations
router.get('/', async (req, res) => {
    let connection;

    try {
        connection = await getConnection();

        let sql = `
            SELECT
                R.RESERVATION_ID,
                R.CUSTOMER_ID,
                R.VEHICLE_ID,
                R.STATION_ID,
                TO_CHAR(R.RESERVATION_DATE, 'YYYY-MM-DD') AS RESERVATION_DATE,
                TO_CHAR(R.START_TIME, 'YYYY-MM-DD"T"HH24:MI') AS START_TIME,
                TO_CHAR(R.END_TIME, 'YYYY-MM-DD"T"HH24:MI') AS END_TIME,
                R.RESERVATION_STATUS,
                C.NAME AS CUSTOMER_NAME,
                V.VEHICLE_NUMBER,
                S.STATION_NAME,
                S.LOCATION AS STATION_LOCATION,
                S.CITY AS STATION_CITY
            FROM RESERVATION R
            JOIN CUSTOMER C ON C.CUSTOMER_ID = R.CUSTOMER_ID
            JOIN VEHICLE V ON V.VEHICLE_ID = R.VEHICLE_ID
            JOIN STATION S ON S.STATION_ID = R.STATION_ID
        `;

        const binds = {};

        if (req.user.role === 'MEMBER') {
            sql += ' WHERE R.CUSTOMER_ID = :customerId';
            binds.customerId = req.user.customerId;
        }

        sql += ' ORDER BY R.RESERVATION_DATE DESC, R.START_TIME DESC';

        const result = await connection.execute(
            sql,
            binds,
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );

        res.json({
            success: true,
            reservations: result.rows
        });

    } catch (error) {
        console.error('Fetch reservations:', error);
        res.status(500).json({
            success: false,
            message: 'Unable to fetch reservations.'
        });

    } finally {
        if (connection) await connection.close();
    }
});


// CREATE reservation
router.post('/', async (req, res) => {
    let connection;

    try {
        const {
            vehicle_id,
            station_id,
            reservation_date,
            start_time,
            customer_id
        } = req.body;

        const vehicleId = Number(vehicle_id);
        const stationId = Number(station_id);

        const customerId = req.user.role === 'ADMIN'
            ? Number(customer_id)
            : Number(req.user.customerId);

        if (
            !Number.isInteger(vehicleId) ||
            !Number.isInteger(stationId) ||
            !Number.isInteger(customerId) ||
            !validDate(reservation_date) ||
            !validStartTime(start_time)
        ) {
            return res.status(400).json({
                success: false,
                message: 'Select a vehicle, station, valid date and hourly start time.'
            });
        }

        const { startDateTime, endDateTime } =
            calculateEndTime(reservation_date, start_time);

        if (new Date(`${reservation_date}T${start_time}:00+05:30`).getTime() <= Date.now()) {
            return res.status(400).json({
                success: false,
                message: 'Reservation must be in the future.'
            });
        }

        connection = await getConnection();

        const vehicle = await connection.execute(
            `SELECT VEHICLE_ID
             FROM VEHICLE
             WHERE VEHICLE_ID = :vehicleId
             AND CUSTOMER_ID = :customerId`,
            { vehicleId, customerId }
        );

        if (!vehicle.rows.length) {
            return res.status(403).json({
                success: false,
                message: 'The selected vehicle does not belong to this customer.'
            });
        }

        const station = await connection.execute(
            'SELECT STATION_ID FROM STATION WHERE STATION_ID = :stationId',
            { stationId }
        );

        if (!station.rows.length) {
            return res.status(400).json({
                success: false,
                message: 'Selected station does not exist.'
            });
        }

        const available = await ensureSlotAvailable(
            connection,
            stationId,
            startDateTime,
            endDateTime
        );

        if (!available) {
            return res.status(409).json({
                success: false,
                message: 'That station time slot is already reserved. Please choose another time.'
            });
        }

        await connection.execute(
            `INSERT INTO RESERVATION (
                RESERVATION_ID,
                CUSTOMER_ID,
                VEHICLE_ID,
                STATION_ID,
                RESERVATION_DATE,
                START_TIME,
                END_TIME,
                RESERVATION_STATUS
            )
            VALUES (
                RESERVATION_SEQ.NEXTVAL,
                :customerId,
                :vehicleId,
                :stationId,
                TO_DATE(:reservationDate, '${DATE_MASK}'),
                TO_DATE(:startDateTime, '${TIME_MASK}'),
                TO_DATE(:endDateTime, '${TIME_MASK}'),
                'PENDING'
            )`,
            {
                customerId,
                vehicleId,
                stationId,
                reservationDate: reservation_date,
                startDateTime,
                endDateTime
            },
            { autoCommit: true }
        );

        res.status(201).json({
            success: true,
            message: 'Reservation submitted successfully.',
            start_time: startDateTime,
            end_time: endDateTime
        });

    } catch (error) {
        console.error('Add reservation:', error);

        if (error.errorNum === 1) {
            return res.status(409).json({
                success: false,
                message: 'That reservation slot has already been booked.'
            });
        }

        if (error.errorNum === 2291) {
            return res.status(400).json({
                success: false,
                message: 'A selected vehicle, customer or station is invalid.'
            });
        }

        res.status(500).json({
            success: false,
            message: 'Unable to create reservation.'
        });

    } finally {
        if (connection) await connection.close();
    }
});


// UPDATE reservation
router.put('/:id', async (req, res) => {
    let connection;

    try {
        const id = Number(req.params.id);

        const {
            vehicle_id,
            station_id,
            reservation_date,
            start_time,
            reservation_status,
            customer_id
        } = req.body;

        const vehicleId = Number(vehicle_id);
        const stationId = Number(station_id);

        if (
            !Number.isInteger(id) ||
            !Number.isInteger(vehicleId) ||
            !Number.isInteger(stationId) ||
            !validDate(reservation_date) ||
            !validStartTime(start_time)
        ) {
            return res.status(400).json({
                success: false,
                message: 'Enter valid vehicle, station, date and start time.'
            });
        }

        const customerId = req.user.role === 'ADMIN'
            ? Number(customer_id)
            : Number(req.user.customerId);

        if (!Number.isInteger(customerId)) {
            return res.status(400).json({
                success: false,
                message: 'Select a valid customer.'
            });
        }

        const { startDateTime, endDateTime } =
            calculateEndTime(reservation_date, start_time);

       if (new Date(`${reservation_date}T${start_time}:00+05:30`).getTime() <= Date.now()) {
            return res.status(400).json({
                success: false,
                message: 'Reservation must be in the future.'
            });
        }

        connection = await getConnection();

        const vehicle = await connection.execute(
            `SELECT VEHICLE_ID
             FROM VEHICLE
             WHERE VEHICLE_ID = :vehicleId
             AND CUSTOMER_ID = :customerId`,
            { vehicleId, customerId }
        );

        if (!vehicle.rows.length) {
            return res.status(403).json({
                success: false,
                message: 'Selected vehicle does not belong to this customer.'
            });
        }

        const station = await connection.execute(
            'SELECT STATION_ID FROM STATION WHERE STATION_ID = :stationId',
            { stationId }
        );

        if (!station.rows.length) {
            return res.status(400).json({
                success: false,
                message: 'Selected station does not exist.'
            });
        }

        const available = await ensureSlotAvailable(
            connection,
            stationId,
            startDateTime,
            endDateTime,
            id
        );

        if (!available) {
            return res.status(409).json({
                success: false,
                message: 'That station time slot is already reserved.'
            });
        }

        let sql;
        const binds = {
            id,
            customerId,
            vehicleId,
            stationId,
            reservationDate: reservation_date,
            startDateTime,
            endDateTime
        };

        if (req.user.role === 'ADMIN') {
            sql = `
                UPDATE RESERVATION
                SET CUSTOMER_ID = :customerId,
                    VEHICLE_ID = :vehicleId,
                    STATION_ID = :stationId,
                    RESERVATION_DATE = TO_DATE(:reservationDate, '${DATE_MASK}'),
                    START_TIME = TO_DATE(:startDateTime, '${TIME_MASK}'),
                    END_TIME = TO_DATE(:endDateTime, '${TIME_MASK}'),
                    RESERVATION_STATUS = :status
                WHERE RESERVATION_ID = :id
            `;

            binds.status = reservation_status || 'PENDING';

        } else {
            sql = `
                UPDATE RESERVATION
                SET VEHICLE_ID = :vehicleId,
                    STATION_ID = :stationId,
                    RESERVATION_DATE = TO_DATE(:reservationDate, '${DATE_MASK}'),
                    START_TIME = TO_DATE(:startDateTime, '${TIME_MASK}'),
                    END_TIME = TO_DATE(:endDateTime, '${TIME_MASK}')
                WHERE RESERVATION_ID = :id
                AND CUSTOMER_ID = :customerId
            `;
        }

        const result = await connection.execute(
            sql,
            binds,
            { autoCommit: true }
        );

        if (!result.rowsAffected) {
            return res.status(404).json({
                success: false,
                message: 'Reservation not found or access denied.'
            });
        }

        res.json({
            success: true,
            message: 'Reservation updated successfully.'
        });

    } catch (error) {
        console.error('Update reservation:', error);

        res.status(500).json({
            success: false,
            message: 'Unable to update reservation.'
        });

    } finally {
        if (connection) await connection.close();
    }
});


// DELETE reservation
router.delete('/:id', async (req, res) => {
    let connection;

    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid reservation ID.'
            });
        }

        connection = await getConnection();

        let sql = 'DELETE FROM RESERVATION WHERE RESERVATION_ID = :id';
        const binds = { id };

        if (req.user.role === 'MEMBER') {
            sql += ' AND CUSTOMER_ID = :customerId';
            binds.customerId = req.user.customerId;
        }

        const result = await connection.execute(
            sql,
            binds,
            { autoCommit: true }
        );

        if (!result.rowsAffected) {
            return res.status(404).json({
                success: false,
                message: 'Reservation not found or access denied.'
            });
        }

        res.json({
            success: true,
            message: 'Reservation cancelled.'
        });

    } catch (error) {
        console.error('Cancel reservation:', error);

        if (error.errorNum === 2292) {
            return res.status(409).json({
                success: false,
                message: 'This reservation has a charging session and cannot be deleted.'
            });
        }

        res.status(500).json({
            success: false,
            message: 'Unable to cancel reservation.'
        });

    } finally {
        if (connection) await connection.close();
    }
});

module.exports = router;