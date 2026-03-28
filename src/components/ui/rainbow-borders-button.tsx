import React from 'react';
import { cn } from "@/lib/utils";

interface RainbowButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
}

export const RainbowButton = React.forwardRef<HTMLButtonElement, RainbowButtonProps>(
  ({ children, className, ...props }, ref) => {
    return (
      <button 
        ref={ref}
        className={cn(
          "rainbow-border relative flex items-center justify-center gap-2.5 px-6 py-3 bg-black rounded-lg border-none text-white cursor-pointer font-bold transition-all duration-200 overflow-visible",
          className
        )}
        {...props}
      >
        {children}
        <style dangerouslySetInnerHTML={{__html: `
          .rainbow-border::before,
          .rainbow-border::after {
            content: '';
            position: absolute;
            left: -2px;
            top: -2px;
            border-radius: inherit;
            background: linear-gradient(45deg, #00f5ff, #0a0a0a, #00ff00, #00f5ff, #0088ff, #00f5ff);
            background-size: 400%;
            width: calc(100% + 4px);
            height: calc(100% + 4px);
            z-index: -1;
            animation: rainbow 10s linear infinite;
          }
          .rainbow-border::after {
            filter: blur(15px);
            opacity: 0.7;
          }
          @keyframes rainbow {
            0% { background-position: 0 0; }
            50% { background-position: 400% 0; }
            100% { background-position: 0 0; }
          }
        `}} />
      </button>
    );
  }
);

RainbowButton.displayName = "RainbowButton";
