import { Avatar } from './PixelArt';
import { useState, useEffect, useRef } from 'react';
import { X, Send, Search, MessageCircle, ArrowLeft, Trash2, Reply } from 'lucide-react';
import axios from 'axios';

export function MessagingCenter({ isOpen, onClose }) {
  const [view, setView] = useState('conversations'); // 'conversations' or 'chat' or 'new'
  const [conversations, setConversations] = useState([]);
  const [activeConversation, setActiveConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [messageText, setMessageText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [newMessageSubject, setNewMessageSubject] = useState('');
  const [replyingTo, setReplyingTo] = useState(null);
  const messagesEndRef = useRef(null);

  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
  const currentUser = JSON.parse(localStorage.getItem('user') || '{}');

  useEffect(() => {
    if (isOpen) {
      fetchConversations();
    }
  }, [isOpen]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const fetchConversations = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const response = await axios.get(
        `${API_URL}/communication/messages/conversations`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (response.data.success) {
        setConversations(response.data.conversations);
      }
    } catch (err) {
      console.error('Error fetching conversations:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchMessages = async (conversationId) => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const response = await axios.get(
        `${API_URL}/communication/messages/conversations/${conversationId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (response.data.success) {
        setMessages(response.data.messages);
      }
    } catch (err) {
      console.error('Error fetching messages:', err);
    } finally {
      setLoading(false);
    }
  };

  const searchUsers = async (query) => {
    if (query.length < 2) {
      setSearchResults([]);
      return;
    }
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(
        `${API_URL}/communication/users/search?query=${query}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (response.data.success) {
        setSearchResults(response.data.users);
      }
    } catch (err) {
      console.error('Error searching users:', err);
    }
  };

  const handleConversationSelect = (conversation) => {
    setActiveConversation(conversation);
    fetchMessages(conversation.conversationId);
    setView('chat');
  };

  const handleNewMessage = (user) => {
    setSelectedUser(user);
    setMessages([]);
    setSearchQuery('');
    setSearchResults([]);
    setView('new');
  };

  const sendMessage = async () => {
    if (!messageText.trim()) return;

    try {
      const token = localStorage.getItem('token');
      const payload = {
        receiverId: view === 'new' ? selectedUser._id : activeConversation.otherUser._id,
        content: messageText,
        subject: view === 'new' && !replyingTo ? newMessageSubject : null,
        parentMessageId: replyingTo?._id || null
      };

      const response = await axios.post(
        `${API_URL}/communication/messages`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        // Add message to local state
        setMessages([...messages, response.data.data]);
        setMessageText('');
        setNewMessageSubject('');
        setReplyingTo(null);

        // If it was a new conversation, switch to chat view
        if (view === 'new') {
          const conversationId = response.data.data.conversationId;
          setActiveConversation({
            conversationId,
            otherUser: selectedUser,
            unreadCount: 0
          });
          setView('chat');
        }

        // Refresh conversations list
        fetchConversations();
      }
    } catch (err) {
      console.error('Error sending message:', err);
    }
  };

  const handleDeleteMessage = async (messageId) => {
    if (!window.confirm('Are you sure you want to delete this message?')) return;

    try {
      const token = localStorage.getItem('token');
      await axios.delete(
        `${API_URL}/communication/messages/${messageId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setMessages(messages.filter(m => m._id !== messageId));
    } catch (err) {
      console.error('Error deleting message:', err);
    }
  };

  const handleReply = (message) => {
    setReplyingTo(message);
    document.getElementById('message-input')?.focus();
  };

  const handleClose = () => {
    setView('conversations');
    setActiveConversation(null);
    setMessages([]);
    setMessageText('');
    setSelectedUser(null);
    setSearchQuery('');
    setSearchResults([]);
    setReplyingTo(null);
    onClose();
  };

  const handleBack = () => {
    setView('conversations');
    setActiveConversation(null);
    setSelectedUser(null);
    setMessages([]);
    setReplyingTo(null);
    fetchConversations();
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 bg-black/50 z-50" onClick={handleClose} />

      {/* Modal */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-lg shadow-xl w-full max-w-5xl h-[90vh] overflow-hidden flex flex-col">
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-gray-200 bg-gradient-to-r from-blue-600 to-cyan-600">
            <div className="flex items-center gap-3">
              {view !== 'conversations' && (
                <button
                  onClick={handleBack}
                  className="cursor-target p-2 text-white hover:bg-white/20 rounded-md transition"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
              )}
              <MessageCircle className="w-6 h-6 text-white" />
              <div>
                <h2 className="text-xl font-semibold text-white">
                  {view === 'conversations' ? 'Messages' : view === 'new' ? 'New Message' : activeConversation?.otherUser?.name}
                </h2>
                <p className="text-sm text-blue-100">
                  {view === 'conversations' ? 'Private messaging' : view === 'new' ? 'Send a message' : activeConversation?.otherUser?.role}
                </p>
              </div>
            </div>
            <button
              onClick={handleClose}
              className="cursor-target p-2 text-white hover:bg-white/20 rounded-md transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Content */}
          {view === 'conversations' ? (
            <div className="flex-1 overflow-hidden flex flex-col">
              {/* Search Bar */}
              <div className="p-4 border-b border-gray-200">
                <button
                  onClick={() => setView('new')}
                  className="cursor-target w-full flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition"
                >
                  <Send className="w-4 h-4" />
                  New Message
                </button>
              </div>

              {/* Conversations List */}
              <div className="flex-1 overflow-y-auto">
                {loading ? (
                  <div className="text-center py-12 text-gray-500">Loading conversations...</div>
                ) : conversations.length === 0 ? (
                  <div className="text-center py-12 text-gray-500">
                    <MessageCircle className="w-12 h-12 mx-auto mb-3 opacity-30" />
                    <p>No conversations yet</p>
                    <p className="text-sm mt-1">Start a new message to begin</p>
                  </div>
                ) : (
                  <div className="divide-y divide-gray-200">
                    {conversations.map((conversation) => (
                      <button
                        key={conversation.conversationId}
                        onClick={() => handleConversationSelect(conversation)}
                        className="cursor-target w-full p-4 hover:bg-gray-50 transition text-left"
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex items-start gap-3 flex-1">
                            <Avatar name={conversation.otherUser?.name} className="h-10 w-10" />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-medium text-gray-900">{conversation.otherUser?.name}</span>
                                <span className="text-xs text-gray-500 capitalize">{conversation.otherUser?.role}</span>
                              </div>
                              <p className="text-sm text-gray-600 truncate mt-1">
                                {conversation.lastMessage?.content}
                              </p>
                              <span className="text-xs text-gray-400 mt-1">
                                {new Date(conversation.lastMessage?.createdAt).toLocaleDateString()}
                              </span>
                            </div>
                          </div>
                          {conversation.unreadCount > 0 && (
                            <span className="ml-2 px-2 py-1 bg-blue-600 text-white text-xs rounded-full">
                              {conversation.unreadCount}
                            </span>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : view === 'new' ? (
            <div className="flex-1 overflow-hidden flex flex-col">
              {/* User Search */}
              <div className="p-4 border-b border-gray-200">
                {selectedUser ? (
                  <div className="flex items-center justify-between p-3 bg-blue-50 rounded-md">
                    <div className="flex items-center gap-3">
                      <Avatar name={selectedUser.name} className="h-10 w-10" />
                      <div>
                        <div className="font-medium text-gray-900">{selectedUser.name}</div>
                        <div className="text-sm text-gray-500 capitalize">{selectedUser.role}</div>
                      </div>
                    </div>
                    <button
                      onClick={() => setSelectedUser(null)}
                      className="cursor-target p-1 text-gray-500 hover:text-red-600 transition"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div className="relative">
                    <div className="flex items-center gap-2 px-3 py-2 border border-gray-300 rounded-md">
                      <Search className="w-4 h-4 text-gray-400" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => {
                          setSearchQuery(e.target.value);
                          searchUsers(e.target.value);
                        }}
                        placeholder="Search users to message..."
                        className="cursor-target flex-1 outline-none"
                      />
                    </div>
                    {searchResults.length > 0 && (
                      <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-md shadow-lg max-h-64 overflow-y-auto">
                        {searchResults.map((user) => (
                          <button
                            key={user._id}
                            onClick={() => handleNewMessage(user)}
                            className="cursor-target w-full text-left px-3 py-2 hover:bg-gray-100 transition"
                          >
                            <div className="text-sm font-medium text-gray-900">{user.name}</div>
                            <div className="text-xs text-gray-500">{user.email} • {user.role}</div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Subject Input */}
              {selectedUser && (
                <div className="p-4 border-b border-gray-200">
                  <input
                    type="text"
                    value={newMessageSubject}
                    onChange={(e) => setNewMessageSubject(e.target.value)}
                    placeholder="Subject (optional)"
                    className="cursor-target w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              )}

              {/* Empty State */}
              {!selectedUser && searchQuery.length < 2 && (
                <div className="flex-1 flex items-center justify-center text-gray-500">
                  <div className="text-center">
                    <Search className="w-12 h-12 mx-auto mb-3 opacity-30" />
                    <p>Search for a user to start messaging</p>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex-1 overflow-hidden flex flex-col">
              {/* Messages Area */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {loading ? (
                  <div className="text-center py-12 text-gray-500">Loading messages...</div>
                ) : messages.length === 0 ? (
                  <div className="text-center py-12 text-gray-500">
                    <MessageCircle className="w-12 h-12 mx-auto mb-3 opacity-30" />
                    <p>No messages yet</p>
                  </div>
                ) : (
                  messages.map((message) => {
                    const isOwn = message.sender._id === currentUser.id;
                    return (
                      <div key={message._id} className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[70%] ${isOwn ? 'items-end' : 'items-start'}`}>
                          {message.parentMessage && (
                            <div className="text-xs text-gray-500 mb-1 px-3">
                              Replying to: {message.parentMessage.content.substring(0, 50)}...
                            </div>
                          )}
                          <div className={`rounded-lg p-3 ${isOwn ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-900'}`}>
                            {message.subject && (
                              <div className={`font-medium mb-1 ${isOwn ? 'text-blue-100' : 'text-gray-700'}`}>
                                {message.subject}
                              </div>
                            )}
                            <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                            <div className="flex items-center justify-between mt-2 gap-3">
                              <span className={`text-xs ${isOwn ? 'text-blue-200' : 'text-gray-500'}`}>
                                {new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </span>
                              <div className="flex items-center gap-1">
                                <button
                                  onClick={() => handleReply(message)}
                                  className={`cursor-target p-1 rounded hover:bg-white/10 transition`}
                                  title="Reply"
                                >
                                  <Reply className="w-3 h-3" />
                                </button>
                                {isOwn && (
                                  <button
                                    onClick={() => handleDeleteMessage(message._id)}
                                    className={`cursor-target p-1 rounded hover:bg-white/10 transition`}
                                    title="Delete"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>
            </div>
          )}

          {/* Message Input */}
          {(view === 'chat' || (view === 'new' && selectedUser)) && (
            <div className="border-t border-gray-200 p-4 bg-gray-50">
              {replyingTo && (
                <div className="mb-2 flex items-center justify-between p-2 bg-blue-50 rounded-md text-sm">
                  <div className="flex items-center gap-2">
                    <Reply className="w-4 h-4 text-blue-600" />
                    <span className="text-gray-700">Replying to: {replyingTo.content.substring(0, 50)}...</span>
                  </div>
                  <button
                    onClick={() => setReplyingTo(null)}
                    className="cursor-target p-1 text-gray-500 hover:text-red-600 transition"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
              <div className="flex items-end gap-2">
                <textarea
                  id="message-input"
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  onKeyPress={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      sendMessage();
                    }
                  }}
                  placeholder="Type your message... (Shift+Enter for new line)"
                  rows={3}
                  className="cursor-target flex-1 px-3 py-2 border border-gray-300 rounded-md resize-none focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <button
                  onClick={sendMessage}
                  disabled={!messageText.trim()}
                  className="cursor-target p-3 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Send className="w-5 h-5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
