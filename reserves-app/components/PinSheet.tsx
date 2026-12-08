"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useStore } from "@/lib/store";
import { Sheet, cx } from "./ui";
import { IconShield } from "./icons";

const LEN = 4;

export function PinSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { unlockCommander, mode } = useStore();
  const [pin, setPin] = useState("");
  const [err, setErr] = useState(false);
  
  const pinRef = useRef("");
  const busyRef = useRef(false);

  const update = useCallback(
    (next: string) => {
      if (busyRef.current) return;
      pinRef.current = next;
      setPin(next);
      if (next.length !== LEN) return;
      busyRef.current = true;
      unlockCommander(next).then((ok) => {
        busyRef.current = false;
        if (ok) {
          pinRef.current = "";
          setPin("");
          onClose();
        } else {
          setErr(true);
          setTimeout(() => {
            pinRef.current = "";
            setPin("");
            setErr(false);
          }, 650);
        }
      });
    },
    [unlockCommander, onClose]
  );
  const press = useCallback((d: string) => pinRef.current.length < LEN && update(pinRef.current + d), [update]);
  const back = useCallback(() => update(pinRef.current.slice(0, -1)), [update]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) press(e.key);
      if (e.key === "Backspace") back();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, press, back]);

  return (
    <Sheet open={open} onClose={onClose} title="כניסה למצב מפקד">
      <div className="flex flex-col items-center pb-2">
        <div className="mb-3 rounded-2xl bg-indigo-50 p-3 text-indigo-600">
          <IconShield size={26} />
        </div>
        <p className="mb-5 text-[13px] text-zinc-500">הזן קוד PIN בן {LEN} ספרות</p>
        <div className={cx("mb-6 flex gap-3", err && "animate-[shake_0.4s]")} dir="ltr">
          {Array.from({ length: LEN }).map((_, i) => (
            <span
              key={i}
              className={cx(
                "size-3.5 rounded-full border-2 transition",
                err ? "border-rose-500 bg-rose-500" : i < pin.length ? "border-zinc-900 bg-zinc-900" : "border-zinc-300"
              )}
            />
          ))}
        </div>
        {err && <p className="-mt-3 mb-3 text-[13px] font-medium text-rose-600">קוד שגוי</p>}
        <div className="grid w-full max-w-[280px] grid-cols-3 gap-2.5" dir="ltr">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫"].map((k, i) =>
            k === "" ? (
              <span key={i} />
            ) : (
              <button
                key={i}
                onClick={() => (k === "⌫" ? back() : press(k))}
                className="h-14 rounded-2xl bg-zinc-100 text-xl font-semibold text-zinc-800 transition active:scale-95 active:bg-zinc-200"
              >
                {k}
              </button>
            )
          )}
        </div>
        {mode === "demo" && <p className="mt-5 text-[12px] text-zinc-400">מצב הדגמה · קוד ברירת מחדל: 1234</p>}
      </div>
      <style>{`@keyframes shake{0%,100%{transform:translateX(0)}25%{transform:translateX(-8px)}75%{transform:translateX(8px)}}`}</style>
    </Sheet>
  );
}
