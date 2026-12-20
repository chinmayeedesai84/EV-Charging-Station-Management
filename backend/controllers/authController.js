const oracledb = require('oracledb');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const { getConnection } = require('../config/db');

// MEMBER AND ADMIN LOGIN
const login = async (req, res) => {
    let connection;

    try {
        const { email, password, role } = req.body;

        if (!email || !password || !role) {
            return res.status(400).json({
                success: false,
                message: 'Email, password and role are required.'
            });
        }

        const normalizedEmail = email.trim().toLowerCase();
        const normalizedRole = role.trim().toUpperCase();

        if (!['ADMIN', 'MEMBER'].includes(normalizedRole)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid account role.'
            });
        }

        connection = await getConnection();

        const result = await connection.execute(
            `SELECT USER_ID, CUSTOMER_ID, EMAIL,
                    PASSWORD_HASH, ROLE
             FROM APP_USER
             WHERE LOWER(EMAIL) = :email`,
            { email: normalizedEmail },
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );

        if (result.rows.length === 0) {
            return res.status(401).json({
                success: false,
                message: 'Invalid email or password.'
            });
        }

        const user = result.rows[0];

        const passwordMatches = await bcrypt.compare(
            password,
            user.PASSWORD_HASH
        );

        if (!passwordMatches || user.ROLE !== normalizedRole) {
            return res.status(401).json({
                success: false,
                message: 'Invalid email, password or account role.'
            });
        }

        const token = jwt.sign(
            {
                userId: user.USER_ID,
                customerId: user.CUSTOMER_ID,
                email: user.EMAIL,
                role: user.ROLE
            },
            process.env.JWT_SECRET,
            { expiresIn: '2h' }
        );

        return res.status(200).json({
            success: true,
            message: 'Login successful.',
            token,
            user: {
                userId: user.USER_ID,
                customerId: user.CUSTOMER_ID,
                email: user.EMAIL,
                role: user.ROLE
            }
        });

    } catch (error) {
        console.error('Login error:', error);

        return res.status(500).json({
            success: false,
            message: 'Login failed.'
        });

    } finally {
        if (connection) {
            await connection.close();
        }
    }
};


// MEMBER REGISTRATION
const register = async (req, res) => {
    let connection;

    try {
        const {
            full_name,
            email,
            phone,
            address,
            password,
            confirm_password
        } = req.body;

        if (
            !full_name ||
            !email ||
            !phone ||
            !address ||
            !password ||
            !confirm_password
        ) {
            return res.status(400).json({
                success: false,
                message: 'All fields are required.'
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                success: false,
                message: 'Password must contain at least 8 characters.'
            });
        }

        if (password !== confirm_password) {
            return res.status(400).json({
                success: false,
                message: 'Passwords do not match.'
            });
        }

        const name = full_name.trim();
        const normalizedEmail = email.trim().toLowerCase();
        const normalizedPhone = phone.trim();
        const normalizedAddress = address.trim();

        if (
            name.length > 100 ||
            normalizedEmail.length > 100 ||
            normalizedPhone.length > 15 ||
            normalizedAddress.length > 200
        ) {
            return res.status(400).json({
                success: false,
                message: 'One or more fields exceed the allowed length.'
            });
        }

        const passwordHash = await bcrypt.hash(password, 12);

        connection = await getConnection();

        // Create customer record
        const customerResult = await connection.execute(
            `INSERT INTO CUSTOMER (
                CUSTOMER_ID, NAME, EMAIL, PHONE, ADDRESS
            )
            VALUES (
                CUSTOMER_SEQ.NEXTVAL, :name, :email, :phone, :address
            )
            RETURNING CUSTOMER_ID INTO :customerId`,
            {
                name,
                email: normalizedEmail,
                phone: normalizedPhone,
                address: normalizedAddress,
                customerId: {
                    dir: oracledb.BIND_OUT,
                    type: oracledb.NUMBER
                }
            }
        );

        const customerId = customerResult.outBinds.customerId[0];

        // Create member login account
        await connection.execute(
            `INSERT INTO APP_USER (
                USER_ID, CUSTOMER_ID, EMAIL, PASSWORD_HASH, ROLE
            )
            VALUES (
                APP_USER_SEQ.NEXTVAL, :customerId,
                :email, :passwordHash, 'MEMBER'
            )`,
            {
                customerId,
                email: normalizedEmail,
                passwordHash
            }
        );

        await connection.commit();

        return res.status(201).json({
            success: true,
            message: 'Member account created successfully.'
        });

    } catch (error) {
        if (connection) {
            await connection.rollback();
        }

        console.error('Registration error:', error);

        if (error.errorNum === 1) {
            return res.status(409).json({
                success: false,
                message: 'An account with this email already exists.'
            });
        }

        return res.status(500).json({
            success: false,
            message: 'Registration failed.'
        });

    } finally {
        if (connection) {
            await connection.close();
        }
    }
};


module.exports = {
    login,
    register
};