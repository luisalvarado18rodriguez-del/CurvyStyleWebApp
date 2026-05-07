import BluetoothEscposPrinter from 'react-native-bluetooth-escpos-printer';

// ─── Store info ──────────────────────────────────────────────────────────────
const STORE_NAME = 'CURVYSTYLE';
const STORE_RUC  = 'RUC: 10703858951';
const STORE_ADDR = 'Lima, Perú';

// Paper width for CX58D: 48mm printable → ~32 chars at default char width
const LINE_WIDTH = 32;

const divider = (char = '-') => char.repeat(LINE_WIDTH);
const center  = (text: string) => {
  const pad = Math.max(0, Math.floor((LINE_WIDTH - text.length) / 2));
  return ' '.repeat(pad) + text;
};
const rpad = (left: string, right: string, width = LINE_WIDTH) => {
  const gap = Math.max(1, width - left.length - right.length);
  return left + ' '.repeat(gap) + right;
};

export interface ReceiptData {
  orderId: number;
  sellerName: string;
  date: string;        // e.g. "07/05/2026 14:32"
  items: {
    productName: string;
    size: string;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
  }[];
  subtotal: number;
  discount: number;
  total: number;
  payments: { method: string; amount: number; reference?: string }[];
}

/**
 * Builds and prints an ESC/POS receipt to the connected Bluetooth printer.
 * Designed for the CX58D 57mm thermal printer (48mm print width).
 */
export async function printReceipt(data: ReceiptData): Promise<void> {
  const P = BluetoothEscposPrinter;

  // ── Header ──────────────────────────────────────────────────────────────
  await P.printerAlign(P.ALIGN.CENTER);
  await P.printText(`${STORE_NAME}\n`, { fonttype: 1, widthtimes: 1, heigthtimes: 1 });
  await P.printText(`${STORE_RUC}\n`, {});
  await P.printText(`${STORE_ADDR}\n`, {});
  await P.printText(`${divider('=')}\n`, {});

  // ── Meta ────────────────────────────────────────────────────────────────
  await P.printerAlign(P.ALIGN.LEFT);
  await P.printText(`Fecha: ${data.date}\n`, {});
  await P.printText(`Vendedor: ${data.sellerName}\n`, {});
  await P.printText(`${divider()}\n`, {});

  // ── Column headers ──────────────────────────────────────────────────────
  await P.printText(rpad('PRODUCTO/TALLA', 'PRECIO') + '\n', {});
  await P.printText(`${divider()}\n`, {});

  // ── Items ────────────────────────────────────────────────────────────────
  for (const item of data.items) {
    const label = `${item.productName} T.${item.size}`.substring(0, 20);
    const price = `S/ ${item.totalPrice.toFixed(2)}`;
    await P.printText(rpad(label, price) + '\n', {});
    await P.printText(`  x${item.quantity} @ S/ ${item.unitPrice.toFixed(2)}\n`, {});
  }

  await P.printText(`${divider()}\n`, {});

  // ── Totals ────────────────────────────────────────────────────────────────
  await P.printText(rpad('Subtotal:', `S/ ${data.subtotal.toFixed(2)}`) + '\n', {});
  if (data.discount > 0) {
    await P.printText(rpad('Descuento:', `-S/ ${data.discount.toFixed(2)}`) + '\n', {});
  }
  await P.printerAlign(P.ALIGN.RIGHT);
  await P.printText(`TOTAL: S/ ${data.total.toFixed(2)}\n`, { fonttype: 1 });
  await P.printerAlign(P.ALIGN.LEFT);
  await P.printText(`${divider()}\n`, {});

  // ── Payments ──────────────────────────────────────────────────────────────
  for (const pmt of data.payments) {
    const line = rpad(pmt.method, `S/ ${pmt.amount.toFixed(2)}`);
    await P.printText(line + '\n', {});
    if (pmt.reference) {
      await P.printText(`  Ref: ${pmt.reference}\n`, {});
    }
  }

  await P.printText(`${divider('=')}\n`, {});

  // ── Footer ────────────────────────────────────────────────────────────────
  await P.printerAlign(P.ALIGN.CENTER);
  await P.printText('Gracias por su compra!\n', {});
  await P.printText(`Boleta #${data.orderId}\n`, {});

  // Feed and cut
  await P.printText('\n\n\n', {});
  await P.cutOnePoint();
}
