const oracledb = require('oracledb');
require('dotenv').config();

// Oracle 11g requires node-oracledb Thick mode. Use the original Oracle XE
// client location as a Windows default; override it in .env on other machines.
const oracleClientDir = process.env.ORACLE_CLIENT_LIB_DIR ||
    (process.platform === 'win32' ? 'C:\\oraclexe\\app\\oracle\\product\\11.2.0\\server\\bin' : null);
if (oracleClientDir) {
    oracledb.initOracleClient({ libDir: oracleClientDir });
}

let pool;

async function connectDB() {
    try {
        pool = await oracledb.createPool({
            user: process.env.DB_USER,
            password: process.env.DB_PASSWORD,
            connectString: process.env.DB_CONNECT_STRING,
            poolMin: 1,
            poolMax: 5,
            poolIncrement: 1
        });

        console.log('Oracle Database Pool Created Successfully!');

    } catch (error) {
        console.error('Oracle Connection Failed:', error);
        throw error;
    }
}

async function getConnection() {
    return await pool.getConnection();
}

async function closePool() {
    if (pool) {
        await pool.close(10);
        console.log('Oracle Connection Pool Closed');
    }
}

module.exports = {
    connectDB,
    getConnection,
    closePool
};