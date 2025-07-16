const express = require('express');
const { protect } = require('../middlewares/authMiddleware');
const chatController = require('../controllers/chatController');

const router = express.Router();

router.use(protect);

// Create a new chat
router.post('/create', chatController.createChat);

// Send a message
router.post('/send', chatController.sendMessage);

// Get chat messages with pagination
router.get('/:chatId/messages', chatController.getChatMessages);

// Mark messages as read
router.put('/:chatId/read', chatController.markMessagesAsRead);

module.exports = router;