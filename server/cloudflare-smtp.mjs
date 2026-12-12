import { Duplex } from 'node:stream';

// Use Workers' native TLS socket; Nodemailer still handles the SMTP protocol,
// authentication and MIME. The fixed hostname is also used for TLS validation.
export function smtpSocket(connect, timeout = 10000) {
  return (_options, callback) => {
    let socket;
    let timer;
    const open = async () => {
      socket = connect({ hostname: 'smtp.qq.com', port: 465 }, { secureTransport: 'on' });
      socket.closed.catch(() => {});
      await Promise.race([
        socket.opened,
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(Object.assign(new Error('smtp-connect-timeout'), { code: 'ETIMEDOUT', command: 'CONN' })), timeout);
        }),
      ]);
      clearTimeout(timer);
      const stream = Duplex.fromWeb({ readable: socket.readable, writable: socket.writable });
      let idleTimer;
      let idleMs = 0;
      const resetIdle = () => {
        clearTimeout(idleTimer);
        if (idleMs) idleTimer = setTimeout(() => stream.emit('timeout'), idleMs);
      };
      stream.setTimeout = (milliseconds) => { idleMs = milliseconds; resetIdle(); return stream; };
      stream.on('data', resetIdle);
      stream.pause();
      stream.once('close', () => { clearTimeout(idleTimer); socket.close().catch(() => {}); });
      callback(null, { connection: stream, secured: true });
    };
    open().catch(error => {
      clearTimeout(timer);
      socket?.close().catch(() => {});
      callback(error);
    });
  };
}
