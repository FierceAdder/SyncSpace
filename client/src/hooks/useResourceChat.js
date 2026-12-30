import { useState, useEffect, useCallback } from 'react';
import { useSocket } from '../context/SocketContext';
import api from '../api/api';

export default function useResourceChat(resourceId) {
  const { socket, isConnected } = useSocket();
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [typingUser, setTypingUser] = useState(null);

  const addOnce = useCallback((comment) => {
    setComments(prev => prev.some(c => c._id === comment._id) ? prev : [...prev, comment]);
  }, []);

  // Again after every reconnect, for whatever was said meanwhile
  useEffect(() => {
    if (!resourceId) return;
    let current = true;
    api.getResourceComments(resourceId)
      .then(data => current && setComments(data.comments || []))
      .catch(err => console.error('Failed to load comments:', err))
      .finally(() => current && setLoading(false));
    return () => { current = false; };
  }, [resourceId, isConnected]);

  // Socket room management
  useEffect(() => {
    if (!socket || !isConnected || !resourceId) return;

    const onDelete = ({ commentId }) => setComments(prev => prev.filter(c => c._id !== commentId));
    const onTyping = ({ userName }) => setTypingUser(userName);
    const onStopTyping = () => setTypingUser(null);

    socket.emit('join_resource', resourceId);
    socket.on('new_comment', addOnce);
    socket.on('delete_comment', onDelete);
    socket.on('user_typing', onTyping);
    socket.on('user_stop_typing', onStopTyping);

    return () => {
      socket.emit('leave_resource', resourceId);
      socket.off('new_comment', addOnce);
      socket.off('delete_comment', onDelete);
      socket.off('user_typing', onTyping);
      socket.off('user_stop_typing', onStopTyping);
    };
  }, [socket, isConnected, resourceId, addOnce]);

  const sendComment = useCallback(async (content) => {
    if (!content.trim()) return;
    try {
      const data = await api.addComment(resourceId, content.trim());
      addOnce(data.comment); // the socket broadcasts it too, unless it is offline
      return data.comment;
    } catch (err) {
      console.error('Failed to send comment:', err);
      throw err;
    }
  }, [resourceId, addOnce]);

  const deleteComment = useCallback(async (commentId) => {
    try {
      await api.deleteComment(commentId);
      setComments(prev => prev.filter(c => c._id !== commentId));
    } catch (err) {
      console.error('Failed to delete comment:', err);
      throw err;
    }
  }, []);

  const emitTyping = useCallback(() => {
    if (socket && isConnected) {
      socket.emit('typing', { resourceId });
    }
  }, [socket, isConnected, resourceId]);

  const emitStopTyping = useCallback(() => {
    if (socket && isConnected) {
      socket.emit('stop_typing', { resourceId });
    }
  }, [socket, isConnected, resourceId]);

  return {
    comments,
    loading,
    sendComment,
    deleteComment,
    typingUser,
    emitTyping,
    emitStopTyping,
    isConnected,
  };
}
