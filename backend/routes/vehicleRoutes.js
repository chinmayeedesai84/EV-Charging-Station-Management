const express = require('express');
const router = express.Router();
const oracledb = require('oracledb');
const { getConnection } = require('../config/db');
const { verifyToken } = require('../middleware/authMiddleware');

router.use(verifyToken);

// GET vehicles
router.get('/', async (req, res) => {
    let connection;

    try {
        connection = await getConnection();

        let sql = `
            SELECT VEHICLE_ID, CUSTOMER_ID, VEHICLE_NUMBER,
                   VEHICLE_MODEL, BATTERY_CAPACITY
            FROM VEHICLE
        `;

        const binds = {};

        if (req.user.role === 'MEMBER') {
            sql += ' WHERE CUSTOMER_ID = :customerId';
            binds.customerId = req.user.customerId;
        }

        sql += ' ORDER BY VEHICLE_ID';

        const result = await connection.execute(
            sql,
            binds,
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );

        res.json({ success: true, vehicles: result.rows });

    } catch (error) {
        console.error('Fetch vehicles:', error);
        res.status(500).json({
            success: false,
            message: 'Unable to fetch vehicles.'
        });
    } finally {
        if (connection) await connection.close();
    }
});

// ADD vehicle
router.post('/', async (req, res) => {
    let connection;

    try {
        const {
            customer_id,
            vehicle_number,
            vehicle_model,
            battery_capacity
        } = req.body;

        const customerId = req.user.role === 'ADMIN'
            ? Number(customer_id)
            : Number(req.user.customerId);

        if (!Number.isInteger(customerId) || !vehicle_number?.trim()) {
            return res.status(400).json({
                success: false,
                message: 'Vehicle number and a valid customer are required.'
            });
        }

        const capacity = battery_capacity === '' ||
            battery_capacity === undefined ||
            battery_capacity === null
            ? null
            : Number(battery_capacity);

        if (capacity !== null && (!Number.isFinite(capacity) || capacity <= 0)) {
            return res.status(400).json({
                success: false,
                message: 'Battery capacity must be a positive number.'
            });
        }

        connection = await getConnection();

        await connection.execute(
            `INSERT INTO VEHICLE
             (VEHICLE_ID, CUSTOMER_ID, VEHICLE_NUMBER, VEHICLE_MODEL, BATTERY_CAPACITY)
             VALUES
             (VEHICLE_SEQ.NEXTVAL, :customerId, :vehicleNumber, :vehicleModel, :batteryCapacity)`,
            {
                customerId,
                vehicleNumber: vehicle_number.trim().toUpperCase(),
                vehicleModel: vehicle_model?.trim() || null,
                batteryCapacity: capacity
            },
            { autoCommit: true }
        );

        res.status(201).json({
            success: true,
            message: 'Vehicle registered successfully.'
        });

    } catch (error) {
        console.error('Add vehicle:', error);

        if (error.errorNum === 1) {
            return res.status(409).json({
                success: false,
                message: 'This vehicle number is already registered.'
            });
        }

        if (error.errorNum === 2291) {
            return res.status(400).json({
                success: false,
                message: 'Customer account not found.'
            });
        }

        res.status(500).json({
            success: false,
            message: 'Unable to register vehicle.'
        });

    } finally {
        if (connection) await connection.close();
    }
});

// UPDATE vehicle
router.put('/:id', async (req, res) => {
    let connection;

    try {
        const id = Number(req.params.id);
        const {
            customer_id,
            vehicle_number,
            vehicle_model,
            battery_capacity
        } = req.body;

        if (!Number.isInteger(id) || !vehicle_number?.trim()) {
            return res.status(400).json({
                success: false,
                message: 'Enter valid vehicle details.'
            });
        }

        const capacity = battery_capacity === '' ||
            battery_capacity === undefined ||
            battery_capacity === null
            ? null
            : Number(battery_capacity);

        if (capacity !== null && (!Number.isFinite(capacity) || capacity <= 0)) {
            return res.status(400).json({
                success: false,
                message: 'Battery capacity must be positive.'
            });
        }

        connection = await getConnection();

        let sql;
        const binds = {
            id,
            vehicleNumber: vehicle_number.trim().toUpperCase(),
            vehicleModel: vehicle_model?.trim() || null,
            batteryCapacity: capacity
        };

        if (req.user.role === 'ADMIN') {
            const customerId = Number(customer_id);

            if (!Number.isInteger(customerId)) {
                return res.status(400).json({
                    success: false,
                    message: 'Select a valid customer.'
                });
            }

            sql = `
                UPDATE VEHICLE
                SET CUSTOMER_ID = :customerId,
                    VEHICLE_NUMBER = :vehicleNumber,
                    VEHICLE_MODEL = :vehicleModel,
                    BATTERY_CAPACITY = :batteryCapacity
                WHERE VEHICLE_ID = :id
            `;

            binds.customerId = customerId;

        } else {
            sql = `
                UPDATE VEHICLE
                SET VEHICLE_NUMBER = :vehicleNumber,
                    VEHICLE_MODEL = :vehicleModel,
                    BATTERY_CAPACITY = :batteryCapacity
                WHERE VEHICLE_ID = :id
                AND CUSTOMER_ID = :customerId
            `;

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
                message: 'Vehicle not found or access denied.'
            });
        }

        res.json({
            success: true,
            message: 'Vehicle updated successfully.'
        });

    } catch (error) {
        console.error('Update vehicle:', error);

        if (error.errorNum === 1) {
            return res.status(409).json({
                success: false,
                message: 'Vehicle number already exists.'
            });
        }

        res.status(500).json({
            success: false,
            message: 'Unable to update vehicle.'
        });

    } finally {
        if (connection) await connection.close();
    }
});

// DELETE vehicle
router.delete('/:id', async (req, res) => {
    let connection;

    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid vehicle ID.'
            });
        }

        connection = await getConnection();

        let sql = 'DELETE FROM VEHICLE WHERE VEHICLE_ID = :id';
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
                message: 'Vehicle not found or access denied.'
            });
        }

        res.json({
            success: true,
            message: 'Vehicle deleted successfully.'
        });

    } catch (error) {
        console.error('Delete vehicle:', error);

        if (error.errorNum === 2292) {
            return res.status(409).json({
                success: false,
                message: 'This vehicle has reservations and cannot be deleted because it is linked to a reservation.'
            });
        }

        res.status(500).json({
            success: false,
            message: 'Unable to delete vehicle.'
        });

    } finally {
        if (connection) await connection.close();
    }
});

module.exports = router;