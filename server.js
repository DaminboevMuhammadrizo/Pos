import express from "express";
import cors from "cors";
import escpos from "escpos";
import escposUSB from "escpos-usb";
import net from "net";

escpos.USB = escposUSB;

const app = express();
app.use(cors());
app.use(express.json({ limit: "10mb" }));

// USB orqali chop etish
app.post("/print", (req, res) => {
  try {
    const devices = escpos.USB.findPrinter();
    console.log("Topilgan printerlar:", devices);

    if (devices.length === 0) {
      return res.status(404).json({ error: "Printer topilmadi" });
    }

    const device = new escpos.USB();
    const printer = new escpos.Printer(device);

    device.open((err) => {
      if (err) return res.status(500).json({ error: err.message });

      printer
        .align("ct")
        .text(req.body.title || "Chek")
        .text("-------------------")
        .text(req.body.text || "")
        .cut()
        .close();

      res.json({ success: true });
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// LAN orqali RAW ESC/POS ma'lumot yuborish (TCP port 9100)
app.post("/print-lan", (req, res) => {
  const { ip, port = 9100, data } = req.body;

  if (!ip) return res.status(400).json({ error: "IP manzil kerak" });
  if (!data) return res.status(400).json({ error: "Ma'lumot kerak" });

  const buffer = Buffer.from(data, "base64");

  const client = new net.Socket();
  let responded = false;

  client.setTimeout(5000);

  client.connect(port, ip, () => {
    client.write(buffer, () => {
      client.end();
      if (!responded) {
        responded = true;
        res.json({ success: true });
      }
    });
  });

  client.on("error", (err) => {
    if (!responded) {
      responded = true;
      res.status(500).json({ error: `Printer ulanish xatosi: ${err.message}` });
    }
    client.destroy();
  });

  client.on("timeout", () => {
    if (!responded) {
      responded = true;
      res.status(500).json({ error: "Printer javob bermadi (timeout)" });
    }
    client.destroy();
  });
});

// Printer mavjudligini tekshirish
app.post("/ping-printer", (req, res) => {
  const { ip, port = 9100 } = req.body;

  if (!ip) return res.status(400).json({ error: "IP manzil kerak" });

  const client = new net.Socket();
  client.setTimeout(3000);

  client.connect(port, ip, () => {
    client.destroy();
    res.json({ success: true, message: "Printer topildi" });
  });

  client.on("error", (err) => {
    res.status(500).json({ error: `Ulanib bo'lmadi: ${err.message}` });
  });

  client.on("timeout", () => {
    client.destroy();
    res.status(500).json({ error: "Printer javob bermadi" });
  });
});

app.listen(3001, () => console.log("Server 3001-portda ishlamoqda"));
