"use client";

import { useEffect } from "react";
import { Toaster as Sonner, toast } from "sonner";

const FLASH_KEY = "flash-toast";

/** Shows a success toast after the next full page load. */
export function flashSuccess(message: string) {
  window.sessionStorage.setItem(FLASH_KEY, message);
}

export function Toaster() {
  return (
    <>
      <Sonner theme="dark" position="top-right" richColors />
      {/* Must stay after <Sonner> so it is listening when the flash fires. */}
      <FlashToast />
    </>
  );
}

function FlashToast() {
  useEffect(() => {
    const message = window.sessionStorage.getItem(FLASH_KEY);

    if (!message) return;

    window.sessionStorage.removeItem(FLASH_KEY);
    toast.success(message);
  }, []);

  return null;
}
