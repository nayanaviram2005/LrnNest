"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useOnClickOutside } from "usehooks-ts";
import { cn } from "@/lib/utils";
import { LucideIcon } from "lucide-react";

interface AccountType {
  title: string;
  icon: LucideIcon;
  value: string;
}

interface AccountTypeSwitcherProps {
  accountTypes: AccountType[];
  className?: string;
  activeColor?: string;
  onChange?: (value: string, index: number) => void;
  defaultSelected?: number;
}

const buttonVariants = {
  initial: {
    gap: 0,
    paddingLeft: ".5rem",
    paddingRight: ".5rem",
  },
  animate: (isSelected: boolean) => ({
    gap: isSelected ? ".5rem" : 0,
    paddingLeft: isSelected ? "1rem" : ".5rem",
    paddingRight: isSelected ? "1rem" : ".5rem",
  }),
};

const spanVariants = {
  initial: { width: 0, opacity: 0 },
  animate: { width: "auto", opacity: 1 },
  exit: { width: 0, opacity: 0 },
};

const transition = { delay: 0.1, type: "spring", bounce: 0, duration: 0.6 };

export function AccountTypeSwitcher({
  accountTypes,
  className,
  activeColor = "text-primary-600",
  onChange,
  defaultSelected = 0,
}: AccountTypeSwitcherProps) {
  const [selected, setSelected] = React.useState<number>(defaultSelected);
  const outsideClickRef = React.useRef(null);

  useOnClickOutside(outsideClickRef, () => {
    // Keep the selection on outside click for account type
  });

  const handleSelect = (index: number) => {
    setSelected(index);
    onChange?.(accountTypes[index].value, index);
  };

  React.useEffect(() => {
    setSelected(defaultSelected);
  }, [defaultSelected]);

  return (
    <div
      ref={outsideClickRef}
      className={cn(
        "flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-gray-200 bg-white p-1.5 shadow-md",
        className
      )}
    >
      {accountTypes.map((accountType, index) => {
        const Icon = accountType.icon;
        return (
          <motion.button
            key={accountType.value}
            variants={buttonVariants}
            initial={false}
            animate="animate"
            custom={selected === index}
            onClick={() => handleSelect(index)}
            transition={transition}
            type="button"
            className={cn(
              "cursor-target relative flex items-center rounded-xl px-4 py-2.5 text-sm font-medium transition-all duration-300",
              selected === index
                ? cn("bg-primary-50 shadow-sm", activeColor)
                : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
            )}
          >
            <motion.div
              animate={{
                scale: selected === index ? 1.1 : 1,
              }}
              transition={{ duration: 0.2 }}
            >
              <Icon size={20} />
            </motion.div>
            <AnimatePresence initial={false}>
              {selected === index && (
                <motion.span
                  variants={spanVariants}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  transition={transition}
                  className="overflow-hidden whitespace-nowrap"
                >
                  {accountType.title}
                </motion.span>
              )}
            </AnimatePresence>
          </motion.button>
        );
      })}
    </div>
  );
}
