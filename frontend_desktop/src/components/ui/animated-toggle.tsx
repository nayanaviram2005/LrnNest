import * as React from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface ToggleOption {
  label: string;
  value: string;
}

interface AnimatedToggleProps {
  options: ToggleOption[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

export function AnimatedToggle({
  options,
  value,
  onChange,
  className,
}: AnimatedToggleProps) {
  const selectedIndex = options.findIndex((option) => option.value === value);

  return (
    <div
      className={cn(
        "inline-flex rounded-full bg-gray-200 p-1 relative",
        className
      )}
    >
      {options.map((option, index) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          className={cn(
            "cursor-target relative z-10 px-6 py-2 rounded-full text-sm font-medium transition-colors duration-200",
            value === option.value
              ? "text-white"
              : "text-gray-700 hover:text-gray-900"
          )}
        >
          {option.label}
        </button>
      ))}
      <motion.div
        className="absolute inset-y-1 bg-primary-600 rounded-full shadow-sm"
        initial={false}
        animate={{
          x: selectedIndex * 100 + "%",
          width: `${100 / options.length}%`,
        }}
        transition={{
          type: "spring",
          stiffness: 300,
          damping: 30,
        }}
        style={{
          width: `calc(${100 / options.length}% - 0.25rem)`,
          marginLeft: "0.125rem",
        }}
      />
    </div>
  );
}
