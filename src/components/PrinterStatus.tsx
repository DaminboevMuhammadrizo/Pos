import { Usb, Unplug, Globe } from "lucide-react";
import { PrinterConnection } from "@/lib/printer";

interface PrinterStatusProps {
  connection: PrinterConnection | null;
}

export function PrinterStatus({ connection }: PrinterStatusProps) {
  const label = connection
    ? connection.type === "usb"
      ? "USB ulangan"
      : connection.type === "serial"
      ? "Serial ulangan"
      : "LAN ulangan"
    : "Ulanmagan";

  return (
    <div className="flex items-center gap-2">
      <div
        className={`h-2 w-2 rounded-full ${
          connection ? "bg-green-500 animate-pulse" : "bg-muted-foreground/30"
        }`}
      />
      <span className="text-xs font-medium text-muted-foreground">
        {label}
      </span>
      {connection ? (
        connection.type === "lan" ? (
          <Globe className="h-3.5 w-3.5 text-green-500" />
        ) : (
          <Usb className="h-3.5 w-3.5 text-green-500" />
        )
      ) : (
        <Unplug className="h-3.5 w-3.5 text-muted-foreground/50" />
      )}
    </div>
  );
}
