const express = require('express');
const router = express.Router();

const authController = require('../controllers/authController');

// Member and Admin Login
router.post('/login', authController.login);

// Member Registration
router.post('/register', authController.register);

module.exports = router;