"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";

interface UpiQrCodeProps {
  upiUri: string;
  size?: number;
}

export default function UpiQrCode({ upiUri, size = 210 }: UpiQrCodeProps) {
  const [dataUrl, setDataUrl] = useState<string>("");

  useEffect(() => {
    let active = true;
    if (!upiUri) {
      setDataUrl("");
      return;
    }

    QRCode.toDataURL(upiUri, {
      width: size,
      margin: 2,
      errorCorrectionLevel: "M",
      color: {
        dark: "#171717",
        light: "#FFFFFF",
      },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch((err) => {
        console.error("Failed to generate UPI QR:", err);
      });

    return () => {
      active = false;
    };
  }, [upiUri, size]);

  if (!dataUrl) {
    return (
      <div
        style={{ width: size, height: size }}
        className="rounded-2xl bg-[#FAFAF8] border border-[#EAEAE7] flex items-center justify-center text-[11px] font-mono text-[#8E8E8E]"
      >
        Generating QR...
      </div>
    );
  }

  return (
    <div className="inline-flex flex-col items-center p-3 rounded-2xl bg-white border border-[#EAEAE7] shadow-sm">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={dataUrl}
        alt="UPI Payment QR Code"
        width={size}
        height={size}
        className="rounded-xl block"
      />
      <span className="text-[10px] font-mono uppercase tracking-wider text-[#6F6F6F] mt-2">
        Scan with GPay · PhonePe · Paytm
      </span>
    </div>
  );
}
