// WebUSB / Serial / LAN connection to POS-80 printer

export type PrinterConnection = {
  type: 'usb' | 'serial' | 'lan';
  write: (data: Uint8Array) => Promise<void>;
  disconnect: () => Promise<void>;
};

export async function connectUSB(): Promise<PrinterConnection> {
  const nav = navigator as any;
  if (!nav.usb) throw new Error("WebUSB qo'llab-quvvatlanmaydi");
  
  const device = await nav.usb.requestDevice({
    filters: [], // Barcha USB qurilmalarni ko'rsatish
  });

  await device.open();
  await device.selectConfiguration(1);
  await device.claimInterface(0);

  const iface = device.configuration!.interfaces[0];
  const endpoint = iface.alternate.endpoints.find(
    (e: any) => e.direction === 'out'
  );

  if (!endpoint) throw new Error("Printer OUT endpoint topilmadi");

  return {
    type: 'usb',
    write: async (data: Uint8Array) => {
      const chunkSize = 4096;
      for (let i = 0; i < data.length; i += chunkSize) {
        const chunk = data.slice(i, i + chunkSize);
        await device.transferOut(endpoint.endpointNumber, chunk);
      }
    },
    disconnect: async () => {
      await device.close();
    },
  };
}

export async function connectSerial(): Promise<PrinterConnection> {
  const nav = navigator as any;
  if (!nav.serial) throw new Error("Web Serial qo'llab-quvvatlanmaydi");
  
  const port = await nav.serial.requestPort();
  await port.open({ baudRate: 9600 });

  const writer = port.writable!.getWriter();

  return {
    type: 'serial',
    write: async (data: Uint8Array) => {
      await writer.write(data);
    },
    disconnect: async () => {
      writer.releaseLock();
      await port.close();
    },
  };
}

export async function connectLAN(
  ip: string,
  port: number = 9100,
  serverUrl: string = 'http://localhost:3001'
): Promise<PrinterConnection> {
  // Avval printerga ulanishni tekshiramiz
  const pingRes = await fetch(`${serverUrl}/ping-printer`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ip, port }),
  });

  if (!pingRes.ok) {
    const err = await pingRes.json();
    throw new Error(err.error || "Printerga ulanib bo'lmadi");
  }

  return {
    type: 'lan',
    write: async (data: Uint8Array) => {
      // Uint8Array ni base64 ga o'tkazamiz
      const base64 = btoa(String.fromCharCode(...data));
      
      const res = await fetch(`${serverUrl}/print-lan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ip, port, data: base64 }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Chop etishda xatolik");
      }
    },
    disconnect: async () => {
      // LAN ulanishda alohida disconnect shart emas
    },
  };
}
