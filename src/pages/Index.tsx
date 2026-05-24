import { useState, useCallback } from "react";
import { Printer, Usb, MonitorSmartphone, Image, Type, Zap, Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ImageUploader } from "@/components/ImageUploader";
import { TextEditor, TextBlock } from "@/components/TextEditor";
import { PrinterStatus } from "@/components/PrinterStatus";
import { connectUSB, connectSerial, connectLAN, PrinterConnection } from "@/lib/printer";
import {
  COMMANDS,
  textToBytes,
  imageToEscPos,
  buildPrintJob,
  concatBytes,
} from "@/lib/escpos";
import { toast } from "sonner";

const Index = () => {
  const [connection, setConnection] = useState<PrinterConnection | null>(null);
  const [imageData, setImageData] = useState<ImageData | null>(null);
  const [textBlocks, setTextBlocks] = useState<TextBlock[]>([]);
  const [printing, setPrinting] = useState(false);
  const [lanIp, setLanIp] = useState("");
  const [lanPort, setLanPort] = useState("9100");
  const [serverUrl, setServerUrl] = useState("http://localhost:3001");
  const [showLanForm, setShowLanForm] = useState(false);
  const [connecting, setConnecting] = useState(false);

  const handleConnect = async (type: "usb" | "serial") => {
    try {
      if (connection) {
        await connection.disconnect();
        setConnection(null);
      }
      const conn = type === "usb" ? await connectUSB() : await connectSerial();
      setConnection(conn);
      toast.success("Printer ulandi!");
    } catch (err: any) {
      toast.error(err.message || "Ulanishda xatolik");
    }
  };

  const handleConnectLAN = async () => {
    if (!lanIp.trim()) {
      toast.error("IP manzilni kiriting");
      return;
    }
    setConnecting(true);
    try {
      if (connection) {
        await connection.disconnect();
        setConnection(null);
      }
      const conn = await connectLAN(lanIp.trim(), parseInt(lanPort) || 9100, serverUrl);
      setConnection(conn);
      setShowLanForm(false);
      toast.success(`Printer ulandi (${lanIp}:${lanPort})!`);
    } catch (err: any) {
      toast.error(err.message || "LAN ulanishda xatolik");
    }
    setConnecting(false);
  };

  const handleDisconnect = async () => {
    if (connection) {
      await connection.disconnect();
      setConnection(null);
      toast.info("Printer uzildi");
    }
  };

  const handleImageReady = useCallback(
    (data: ImageData, _canvas?: HTMLCanvasElement) => {
      setImageData(data);
    },
    []
  );

  const handleTextReady = useCallback((blocks: TextBlock[]) => {
    setTextBlocks(blocks);
  }, []);

  const printImage = async () => {
    if (!connection || !imageData) return;
    setPrinting(true);
    try {
      const imgBytes = imageToEscPos(imageData);
      const job = buildPrintJob([COMMANDS.ALIGN_CENTER, imgBytes]);
      await connection.write(job);
      toast.success("Rasm chop etildi!");
    } catch (err: any) {
      toast.error(err.message || "Chop etishda xatolik");
    }
    setPrinting(false);
  };

  const printText = async () => {
    if (!connection || textBlocks.length === 0) return;
    setPrinting(true);
    try {
      const parts: Uint8Array[] = [];

      for (const block of textBlocks) {
        // Alignment
        if (block.align === "center") parts.push(COMMANDS.ALIGN_CENTER);
        else if (block.align === "right") parts.push(COMMANDS.ALIGN_RIGHT);
        else parts.push(COMMANDS.ALIGN_LEFT);

        // Bold
        if (block.bold) parts.push(COMMANDS.BOLD_ON);

        // Size
        if (block.size === "double-height") parts.push(COMMANDS.DOUBLE_HEIGHT);
        else if (block.size === "double-width") parts.push(COMMANDS.DOUBLE_WIDTH);
        else if (block.size === "double") parts.push(COMMANDS.DOUBLE_SIZE);
        else if (block.size === "triple") parts.push(COMMANDS.TRIPLE_SIZE);
        else if (block.size === "quad") parts.push(COMMANDS.QUAD_SIZE);
        else if (block.size === "max") parts.push(COMMANDS.MAX_SIZE);
        else parts.push(COMMANDS.NORMAL_SIZE);

        parts.push(textToBytes(block.text));
        parts.push(COMMANDS.FEED_LINE);

        // Reset
        parts.push(COMMANDS.BOLD_OFF);
        parts.push(COMMANDS.NORMAL_SIZE);
      }

      const job = buildPrintJob(parts);
      await connection.write(job);
      toast.success("Matn chop etildi!");
    } catch (err: any) {
      toast.error(err.message || "Chop etishda xatolik");
    }
    setPrinting(false);
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card">
        <div className="container mx-auto flex items-center justify-between px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary">
              <Printer className="h-5 w-5 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-foreground">
                POS-80 Print
              </h1>
              <p className="text-xs text-muted-foreground">
                Termal printer boshqaruvi
              </p>
            </div>
          </div>
          <PrinterStatus connection={connection} />
        </div>
      </header>

      <main className="container mx-auto px-4 py-6 max-w-2xl space-y-6">
        {/* Connection Card */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Zap className="h-4 w-4 text-accent" />
              Printerga ulanish
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex gap-2 flex-wrap">
              <Button
                onClick={() => handleConnect("usb")}
                variant={connection?.type === "usb" ? "default" : "outline"}
                size="sm"
              >
                <Usb className="h-4 w-4 mr-2" />
                USB orqali
              </Button>
              <Button
                onClick={() => handleConnect("serial")}
                variant={connection?.type === "serial" ? "default" : "outline"}
                size="sm"
              >
                <MonitorSmartphone className="h-4 w-4 mr-2" />
                Serial orqali
              </Button>
              <Button
                onClick={() => setShowLanForm(!showLanForm)}
                variant={connection?.type === "lan" ? "default" : "outline"}
                size="sm"
              >
                <Globe className="h-4 w-4 mr-2" />
                LAN orqali
              </Button>
              {connection && (
                <Button
                  onClick={handleDisconnect}
                  variant="destructive"
                  size="sm"
                >
                  Uzish
                </Button>
              )}
            </div>
            {showLanForm && (
              <div className="mt-3 space-y-2">
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">
                    Server manzili (node server.js ishlab turgan kompyuter)
                  </label>
                  <Input
                    placeholder="http://192.168.0.100:3001"
                    value={serverUrl}
                    onChange={(e) => setServerUrl(e.target.value)}
                  />
                </div>
                <div className="flex gap-2 items-end">
                  <div className="flex-1">
                    <label className="text-xs text-muted-foreground mb-1 block">
                      Printer IP manzili
                    </label>
                    <Input
                      placeholder="192.168.0.119"
                      value={lanIp}
                      onChange={(e) => setLanIp(e.target.value)}
                    />
                  </div>
                  <div className="w-24">
                    <label className="text-xs text-muted-foreground mb-1 block">
                      Port
                    </label>
                    <Input
                      placeholder="9100"
                      value={lanPort}
                      onChange={(e) => setLanPort(e.target.value)}
                    />
                  </div>
                  <Button
                    onClick={handleConnectLAN}
                    disabled={connecting}
                    size="sm"
                  >
                    {connecting ? "Ulanmoqda..." : "Ulash"}
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Main Tabs */}
        <Tabs defaultValue="image" className="w-full">
          <TabsList className="w-full">
            <TabsTrigger value="image" className="flex-1 gap-2">
              <Image className="h-4 w-4" />
              Rasm
            </TabsTrigger>
            <TabsTrigger value="text" className="flex-1 gap-2">
              <Type className="h-4 w-4" />
              Matn
            </TabsTrigger>
          </TabsList>

          <TabsContent value="image" className="mt-4 space-y-4">
            <ImageUploader onImageReady={handleImageReady} />
            {imageData && (
              <Button
                onClick={printImage}
                disabled={!connection || printing}
                className="w-full"
                size="lg"
              >
                <Printer className="h-4 w-4 mr-2" />
                {printing ? "Chop etilmoqda..." : "Rasmni chop etish"}
              </Button>
            )}
          </TabsContent>

          <TabsContent value="text" className="mt-4 space-y-4">
            <TextEditor onTextReady={handleTextReady} />
            <Button
              onClick={printText}
              disabled={!connection || printing || textBlocks.length === 0}
              className="w-full"
              size="lg"
            >
              <Printer className="h-4 w-4 mr-2" />
              {printing ? "Chop etilmoqda..." : "Matnni chop etish"}
            </Button>
          </TabsContent>
        </Tabs>

        {/* Info */}
        <p className="text-center text-xs text-muted-foreground">
          POS-80 (80mm) termal printer uchun · ESC/POS protokoli
        </p>
      </main>
    </div>
  );
};

export default Index;
