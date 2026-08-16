/**
 * Utility IPC Handlers (WhatsApp, Print, Window Controls)
 */
const { shell, BrowserWindow } = require('electron');

/**
 * Open WhatsApp with message
 */
function handleOpenWhatsapp(event, { phone, message }) {
  try {
    if (!phone || !message) {
      return { success: false, error: 'Phone and message are required' };
    }

    const cleanPhone = phone.replace(/[^0-9]/g, '');
    const url = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
    shell.openExternal(url);
    
    return { success: true };

  } catch (err) {
    console.error('Open WhatsApp error:', err);
    return { success: false, error: 'Failed to open WhatsApp' };
  }
}

/**
 * Print content
 */
function handlePrint(event, content) {
  try {
    if (!content) {
      return { success: false, error: 'Content is required' };
    }

    const printWindow = new BrowserWindow({
      width: 400, 
      height: 600, 
      show: false,
      webPreferences: { 
        nodeIntegration: false, 
        contextIsolation: true 
      }
    });
    
    printWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(content)}`);
    
    printWindow.webContents.once('did-finish-load', () => {
      printWindow.webContents.print({ silent: false, printBackground: true }, () => {
        printWindow.close();
      });
    });
    
    return { success: true };

  } catch (err) {
    console.error('Print error:', err);
    return { success: false, error: 'Failed to print' };
  }
}

module.exports = {
  handleOpenWhatsapp,
  handlePrint
};
