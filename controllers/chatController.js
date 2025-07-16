const Chat = require('../models/chatModel');
const User = require('../models/userModel');
const { broadcastMessage } = require('../config/websocket'); // Import WebSocket broadcast function

// Create a new chat
exports.createChat = async (req, res) => {
  const { participants } = req.body;

  if (!participants || participants.length < 2) {
    return res.status(400).json({ message: "At least two participants are required" });
  }

  try {
    const chat = new Chat({ participants });
    await chat.save();

    res.status(201).json({ message: "Chat created successfully", chat });
  } catch (err) {
    console.error("Create chat error:", err);
    res.status(500).json({ message: "Failed to create chat", error: err.message });
  }
};

// Send a message
exports.sendMessage = async (req, res) => {
  const { chatId, content, media } = req.body;
  const senderId = req.user.id;

  if (!chatId || (!content && (!media || media.length === 0))) {
    return res.status(400).json({ message: "Chat ID and message content or media are required" });
  }

  try {
    const chat = await Chat.findById(chatId);
    if (!chat) {
      return res.status(404).json({ message: "Chat not found" });
    }

    const message = {
      sender: senderId,
      content: content || "",
      media: media || [],
      timestamp: new Date()
    };

    chat.messages.push(message);
    chat.unreadCount += 1; // Increment unread count for participants other than the sender
    chat.updatedAt = Date.now();
    await chat.save();

    // Broadcast the message to participants via WebSocket
    broadcastMessage(chat.participants, {
      chatId,
      senderId,
      content: message.content,
      media: message.media,
      timestamp: message.timestamp
    });

    res.status(200).json({ message: "Message sent successfully", chat });
  } catch (err) {
    console.error("Send message error:", err);
    res.status(500).json({ message: "Failed to send message", error: err.message });
  }
};

// Get chat messages
exports.getChatMessages = async (req, res) => {
  const { chatId } = req.params;
  const { page = 1, limit = 20 } = req.query; // Default pagination values

  try {
    const chat = await Chat.findById(chatId).populate('participants', 'name profilePicture');
    if (!chat) {
      return res.status(404).json({ message: "Chat not found" });
    }

    // Paginate messages
    const totalMessages = chat.messages.length;
    const paginatedMessages = chat.messages.slice((page - 1) * limit, page * limit);

    res.status(200).json({
      messages: paginatedMessages,
      totalMessages,
      currentPage: page,
      totalPages: Math.ceil(totalMessages / limit)
    });
  } catch (err) {
    console.error("Get chat messages error:", err);
    res.status(500).json({ message: "Failed to fetch messages", error: err.message });
  }
};

// Mark messages as read
exports.markMessagesAsRead = async (req, res) => {
  const { chatId } = req.params;
  const userId = req.user.id;

  try {
    const chat = await Chat.findById(chatId);
    if (!chat) {
      return res.status(404).json({ message: "Chat not found" });
    }

    chat.messages.forEach(message => {
      if (message.sender.toString() !== userId) {
        message.isRead = true;
      }
    });

    chat.unreadCount = 0; // Reset unread count for the user
    await chat.save();

    res.status(200).json({ message: "Messages marked as read" });
  } catch (err) {
    console.error("Mark messages as read error:", err);
    res.status(500).json({ message: "Failed to mark messages as read", error: err.message });
  }
};