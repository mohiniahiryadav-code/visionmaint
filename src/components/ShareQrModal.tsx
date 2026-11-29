"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Check, Copy, Download, QrCode, X } from "lucide-react";

interface Props {
  open: boolean;
  onClose: () => void;
}

export function ShareQrModal({ open, onClose }: Props) {
  const [targetPath, setTargetPath] = useState<"/" | "/glasses-display">("/");
  const [origin, setOrigin] = useState(
    process.env.NEXT_PUBLIC_SITE_URL || ""
  );
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin);
    }
  }, [open]);

  const shareUrl = targetPath === "/" ? origin : `${origin}${targetPath}`;

  useEffect(() => {
    if (!open || !shareUrl) return;
    let active = true;
    QRCode.toDataURL(shareUrl, {
      width: 280,
      margin: 2,
      color: {
        dark: "#0B0D10",
        light: "#FFFFFF",
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [open, shareUrl]);

  if (!open) return null;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const a = document.createElement("a");
    a.href = qrDataUrl;
    a.download =
      targetPath === "/"
        ? "visionmaint-console-qr.png"
        : "visionmaint-glasses-display-qr.png";
    a.click();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Share Live Prototype & QR Code"
      className="fixed inset-0 z-50 bg-[#0B0D10]/60 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#D8E1EC] bg-white shadow-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between bg-[#F8FAFC]">
          <div className="flex items-center gap-2">
            <QrCode className="h-4 w-4 text-[#0F172A]" />
            <div>
              <div className="eyebrow text-[#1D4E78]">TRY THE PROTOTYPE</div>
              <h2 className="font-display text-sm font-bold text-[#0F172A] uppercase">
                Share Live URL &amp; Slide QR
              </h2>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close Share QR modal"
            onClick={onClose}
            className="p-1.5 rounded-full text-[#64748B] hover:text-[#0F172A] hover:bg-[#E2E8F0]/50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Target Selector */}
          <div className="grid grid-cols-2 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] p-1">
            <button
              type="button"
              onClick={() => setTargetPath("/")}
              className={`py-1.5 rounded-full text-xs font-semibold transition-colors ${
                targetPath === "/"
                  ? "bg-[#0B0D10] text-white"
                  : "text-[#475569] hover:text-[#0F172A]"
              }`}
            >
              Main Console (/)
            </button>
            <button
              type="button"
              onClick={() => setTargetPath("/glasses-display")}
              className={`py-1.5 rounded-full text-xs font-semibold transition-colors ${
                targetPath === "/glasses-display"
                  ? "bg-[#0B0D10] text-white"
                  : "text-[#475569] hover:text-[#0F172A]"
              }`}
            >
              Glasses Display
            </button>
          </div>

          {/* Scannable QR Display */}
          <div className="flex flex-col items-center justify-center rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-5">
            {qrDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={qrDataUrl}
                alt={`QR Code for ${shareUrl}`}
                className="w-52 h-52 rounded-xl border border-[#E2E8F0] bg-white p-2"
              />
            ) : (
              <div className="w-52 h-52 flex items-center justify-center text-xs text-[#64748B]">
                Generating QR...
              </div>
            )}
            <div className="mt-3 text-[11px] font-mono text-[#475569] break-all text-center">
              {shareUrl}
            </div>
          </div>

          {/* Copy & Download Actions */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-[#0B0D10] hover:bg-[#1E293B] text-white text-xs font-semibold transition-colors"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#4ADE80]" /> Copied Link!
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" /> Copy Link
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleDownloadQr}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[#0F172A] text-xs font-semibold"
            >
              <Download className="h-3.5 w-3.5" /> Save QR
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
