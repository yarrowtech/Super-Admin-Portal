let ioInstance = null;
let onlineUsersMap = null;

const registerSocket = (io, onlineUsers) => {
  ioInstance = io;
  onlineUsersMap = onlineUsers;
};

const emitToUser = (userId, event, payload) => {
  if (!ioInstance || !userId) return;
  const socketId = onlineUsersMap?.get(String(userId));
  if (socketId) {
    ioInstance.to(socketId).emit(event, payload);
  }
};

const salesRoom = 'sales:reports';
const joinSalesReports = (socket) => {
  if (!['media_sales', 'admin', 'super_admin', 'ceo'].includes(socket.data.role)) return;
  socket.join(salesRoom);
  socket.emit('sales:ready');
};

const notifySalesChange = () => ioInstance?.to(salesRoom).emit('sales:changed');
const notifyFormVisit = () => ioInstance?.to(salesRoom).emit('sales:visit');

module.exports = { registerSocket, emitToUser, joinSalesReports, notifySalesChange, notifyFormVisit };
