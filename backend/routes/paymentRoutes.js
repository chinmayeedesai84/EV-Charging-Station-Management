const express = require('express');
const router = express.Router();
const oracledb = require('oracledb');

const { getConnection } = require('../config/db');
const { verifyToken, allowRoles } = require('../middleware/authMiddleware');

router.use(verifyToken);

// GET ALL PAYMENTS
router.get('/', async (req, res) => {
    let connection;

    try {
        connection = await getConnection();

        let sql = `
            SELECT
                P.PAYMENT_ID,
                P.SESSION_ID,
                R.CUSTOMER_ID,
                C.NAME AS CUSTOMER_NAME,
                CS.ENERGY_CONSUMED,
                P.AMOUNT,
                P.PAYMENT_DATE,
                P.PAYMENT_METHOD,
                P.PAYMENT_STATUS
            FROM PAYMENT P
            JOIN CHARGING_SESSION CS
                ON CS.SESSION_ID = P.SESSION_ID
            JOIN RESERVATION R
                ON R.RESERVATION_ID = CS.RESERVATION_ID
            JOIN CUSTOMER C
                ON C.CUSTOMER_ID = R.CUSTOMER_ID
        `;

        const binds = {};

        if (req.user.role === 'MEMBER') {
            sql += ' WHERE R.CUSTOMER_ID = :customerId';
            binds.customerId = req.user.customerId;
        }

        sql += ' ORDER BY P.PAYMENT_ID DESC';

        const result = await connection.execute(
            sql,
            binds,
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );

        res.json({
            success: true,
            payments: result.rows
        });

    } catch (error) {
        console.error('Fetch payments:', error);

        res.status(500).json({
            success: false,
            message: 'Unable to fetch payments.'
        });

    } finally {
        if (connection) await connection.close();
    }
});


// CREATE PAYMENT
router.post('/', allowRoles('ADMIN'), async (req, res) => {
    let connection;

    try {
        const {
            session_id,
            amount,
            payment_method,
            payment_status
        } = req.body;

        const sessionId = Number(session_id);
        const paymentAmount = Number(amount);

        if (
            !Number.isInteger(sessionId) ||
            amount === undefined ||
            amount === '' ||
            !Number.isFinite(paymentAmount) ||
            paymentAmount < 0 ||
            !payment_method?.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: 'Enter a valid session, payment amount and payment method.'
            });
        }

        connection = await getConnection();

        const session = await connection.execute(
            `SELECT SESSION_ID
             FROM CHARGING_SESSION
             WHERE SESSION_ID = :sessionId`,
            { sessionId }
        );

        if (!session.rows.length) {
            return res.status(400).json({
                success: false,
                message: 'Selected charging session does not exist.'
            });
        }

        const duplicate = await connection.execute(
            `SELECT PAYMENT_ID
             FROM PAYMENT
             WHERE SESSION_ID = :sessionId`,
            { sessionId }
        );

        if (duplicate.rows.length) {
            return res.status(409).json({
                success: false,
                message: 'A payment already exists for this session.'
            });
        }

        await connection.execute(
            `INSERT INTO PAYMENT (
                PAYMENT_ID,
                SESSION_ID,
                AMOUNT,
                PAYMENT_DATE,
                PAYMENT_METHOD,
                PAYMENT_STATUS
            )
            VALUES (
                PAYMENT_SEQ.NEXTVAL,
                :sessionId,
                :amount,
                SYSDATE,
                :method,
                :status
            )`,
            {
                sessionId,
                amount: paymentAmount,
                method: payment_method.trim(),
                status: payment_status || 'PENDING'
            },
            { autoCommit: true }
        );

        res.status(201).json({
            success: true,
            message: 'Payment created successfully.'
        });

    } catch (error) {
        console.error('Create payment:', error);

        res.status(500).json({
            success: false,
            message: 'Unable to create payment.'
        });

    } finally {
        if (connection) await connection.close();
    }
});


// UPDATE PAYMENT
router.put('/:id', allowRoles('ADMIN'), async (req, res) => {
    let connection;

    try {
        const id = Number(req.params.id);

        const {
            session_id,
            amount,
            payment_method,
            payment_status
        } = req.body;

        const sessionId = Number(session_id);
        const paymentAmount = Number(amount);

        if (
            !Number.isInteger(id) ||
            !Number.isInteger(sessionId) ||
            amount === undefined ||
            amount === '' ||
            !Number.isFinite(paymentAmount) ||
            paymentAmount < 0 ||
            !payment_method?.trim() ||
            !payment_status?.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: 'Enter valid payment details.'
            });
        }

        connection = await getConnection();

        const session = await connection.execute(
            `SELECT SESSION_ID
             FROM CHARGING_SESSION
             WHERE SESSION_ID = :sessionId`,
            { sessionId }
        );

        if (!session.rows.length) {
            return res.status(400).json({
                success: false,
                message: 'Selected charging session does not exist.'
            });
        }

        const duplicate = await connection.execute(
            `SELECT PAYMENT_ID
             FROM PAYMENT
             WHERE SESSION_ID = :sessionId
             AND PAYMENT_ID <> :id`,
            { sessionId, id }
        );

        if (duplicate.rows.length) {
            return res.status(409).json({
                success: false,
                message: 'A different payment already exists for this session.'
            });
        }

        const result = await connection.execute(
            `UPDATE PAYMENT
             SET SESSION_ID = :sessionId,
                 AMOUNT = :amount,
                 PAYMENT_METHOD = :method,
                 PAYMENT_STATUS = :status
             WHERE PAYMENT_ID = :id`,
            {
                id,
                sessionId,
                amount: paymentAmount,
                method: payment_method.trim(),
                status: payment_status.trim()
            },
            { autoCommit: true }
        );

        if (!result.rowsAffected) {
            return res.status(404).json({
                success: false,
                message: 'Payment not found.'
            });
        }

        res.json({
            success: true,
            message: 'Payment updated successfully.'
        });

    } catch (error) {
        console.error('Update payment:', error);

        res.status(500).json({
            success: false,
            message: 'Unable to update payment.'
        });

    } finally {
        if (connection) await connection.close();
    }
});


// DELETE PAYMENT
router.delete('/:id', allowRoles('ADMIN'), async (req, res) => {
    let connection;

    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid payment ID.'
            });
        }

        connection = await getConnection();

        const result = await connection.execute(
            `DELETE FROM PAYMENT
             WHERE PAYMENT_ID = :id`,
            { id },
            { autoCommit: true }
        );

        if (!result.rowsAffected) {
            return res.status(404).json({
                success: false,
                message: 'Payment not found.'
            });
        }

        res.json({
            success: true,
            message: 'Payment deleted successfully.'
        });

    } catch (error) {
        console.error('Delete payment:', error);

        res.status(500).json({
            success: false,
            message: 'Unable to delete payment.'
        });

    } finally {
        if (connection) await connection.close();
    }
});

module.exports = router;