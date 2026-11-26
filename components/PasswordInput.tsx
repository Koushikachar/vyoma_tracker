"use client";
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
// Password field with a show/hide eye. Takes every normal <input> prop; the eye button never submits the form.
export default function PasswordInput({ className = "", ...p }: Omit<React.InputHTMLAttributes<HTMLInputElement>, "type">) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input {...p} type={show ? "text" : "password"} className={`${className} pr-12`} />
      <button type="button" onClick={() => setShow(s => !s)} aria-label={show ? "Hide password" : "Show password"} aria-pressed={show}
        className="absolute inset-y-0 right-1 my-auto grid h-10 w-10 place-items-center rounded-lg text-muted transition hover:text-fg focus-visible:outline-2 focus-visible:outline-brand">
        {show ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
}
