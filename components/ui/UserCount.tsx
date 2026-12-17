"use client";

import * as React from "react";
import { motion, useMotionValue, animate } from "framer-motion";
import { Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/hooks/useLanguage";

interface CounterProps {
  value: number;
  duration?: number;
  className?: string;
}

const AnimatedCounter: React.FC<CounterProps> = ({
  value,
  duration = 2,
  className,
}) => {
  const [displayValue, setDisplayValue] = React.useState(0);
  const motionValue = useMotionValue(0);

  React.useEffect(() => {
    const controls = animate(motionValue, value, {
      duration,
      ease: "easeOut",
      onUpdate: (latest) => {
        setDisplayValue(Math.floor(latest));
      },
    });

    return controls.stop;
  }, [value, duration, motionValue]);

  const formatNumber = (num: number) => {
    return num.toLocaleString();
  };

  return <span className={className}>{formatNumber(displayValue)}</span>;
};

interface UserBaseCounterProps {
  totalUsers?: number;
  append?: string;
  className?: string;
}

export const UserBaseCounter: React.FC<UserBaseCounterProps> = ({
  totalUsers = 500,
  append = "M+",
  className,
}) => {
  const { t } = useLanguage();
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6 }}
      className={cn("text-left flex flex-col items-start", className)}
    >
      <div className="flex items-center gap-3 md:gap-4 text-white">
        <Users
          className="size-9 md:size-11 shrink-0"
          strokeWidth={1.75}
          aria-hidden
        />
        <span className="text-4xl md:text-5xl font-bold tracking-tight text-green-400">
          <AnimatedCounter value={totalUsers} duration={1.5} />
          {append}
        </span>
        <span className="text-2xl md:text-3xl font-medium">
          {t.landing.activeUsers}
        </span>
      </div>
    </motion.div>
  );
};
