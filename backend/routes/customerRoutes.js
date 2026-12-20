const express = require('express');
const router = express.Router();
const oracledb = require('oracledb');

const { getConnection } = require('../config/db');
const { verifyToken, allowRoles } = require('../middleware/authMiddleware');

// Only authenticated ADMIN users can access customer management
router.use(verifyToken, allowRoles('ADMIN'));

// GET all customers
router.get('/', async (req, res) => {
    let connection;

    try {
        connection = await getConnection();

        const result = await connection.execute(
            `SELECT * FROM CUSTOMER ORDER BY CUSTOMER_ID`,
            [],
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );

        res.json({
            success: true,
            customers: result.rows
        });

    } catch (error) {
        console.error('Fetch customers error:', error);

        res.status(500).json({
            success: false,
            message: 'Unable to fetch customers'
        });

    } finally {
        if (connection) await connection.close();
    }
});

// POST new customer
router.post('/', async (req, res) => {
    let connection;

    try {
        const { name, email, phone, address } = req.body;

        if (!name || !String(name).trim()) {
            return res.status(400).json({
                success: false,
                message: 'Customer name is required'
            });
        }

        connection = await getConnection();

        await connection.execute(
            `INSERT INTO CUSTOMER
             (CUSTOMER_ID, NAME, EMAIL, PHONE, ADDRESS)
             VALUES (CUSTOMER_SEQ.NEXTVAL, :name, :email, :phone, :address)`,
            { name: String(name).trim(), email: email || null, phone: phone || null, address: address || null },
            { autoCommit: true }
        );

        res.status(201).json({
            success: true,
            message: 'Customer added successfully'
        });

    } catch (error) {
        console.error('Add customer error:', error);

        res.status(500).json({
            success: false,
            message: 'Unable to add customer'
        });

    } finally {
        if (connection) await connection.close();
    }
});

// PUT update customer
router.put('/:id', async (req, res) => {
    let connection;

    try {
        const id = Number(req.params.id);
        const { name, email, phone, address } = req.body;

        if (!Number.isInteger(id) || !name) {
            return res.status(400).json({
                success: false,
                message: 'Valid customer ID and name are required'
            });
        }

        connection = await getConnection();

        const result = await connection.execute(
            `UPDATE CUSTOMER
             SET NAME = :name,
                 EMAIL = :email,
                 PHONE = :phone,
                 ADDRESS = :address
             WHERE CUSTOMER_ID = :id`,
            { id, name, email, phone, address },
            { autoCommit: true }
        );

        if (result.rowsAffected === 0) {
            return res.status(404).json({
                success: false,
                message: 'Customer not found'
            });
        }

        res.json({
            success: true,
            message: 'Customer updated successfully'
        });

    } catch (error) {
        console.error('Update customer error:', error);

        res.status(500).json({
            success: false,
            message: 'Unable to update customer'
        });

    } finally {
        if (connection) await connection.close();
    }
});

// DELETE customer
router.delete('/:id', async (req, res) => {
    let connection;

    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid customer ID'
            });
        }

        connection = await getConnection();

        const result = await connection.execute(
            `DELETE FROM CUSTOMER WHERE CUSTOMER_ID = :id`,
            { id },
            { autoCommit: true }
        );

        if (result.rowsAffected === 0) {
            return res.status(404).json({
                success: false,
                message: 'Customer not found'
            });
        }

        res.json({
            success: true,
            message: 'Customer deleted successfully'
        });

    } catch (error) {
        console.error('Delete customer error:', error);

        if (error.errorNum === 2292) {
            return res.status(409).json({
                success: false,
                message: 'Cannot delete customer because related vehicles or reservations exist.'
            });
        }

        res.status(500).json({
            success: false,
            message: 'Unable to delete customer'
        });

    } finally {
        if (connection) await connection.close();
    }
});

module.exports = router;