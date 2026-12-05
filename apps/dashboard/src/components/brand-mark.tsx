import Image from "next/image";
import { cn } from "@/lib/utils";

const MARK = "/assets/logo/logo.png";
const WORDMARK = "/assets/logo/logofull.png";

export function BrandMark({
  className,
  size = 28,
}: {
  className?: string;
  size?: number;
}) {
  return (
    <Image
      src={MARK}
      alt=""
      width={size}
      height={size}
      className={cn("shrink-0 object-contain", className)}
      aria-hidden
      priority={size <= 48}
    />
  );
}

/** Header / compact lockup — mark + text */
export function BrandLockup({
  className,
  markSize = 22,
  textClassName,
  useWordmarkImage = false,
  wordmarkHeight = 28,
}: {
  className?: string;
  markSize?: number;
  textClassName?: string;
  useWordmarkImage?: boolean;
  wordmarkHeight?: number;
}) {
  if (useWordmarkImage) {
    const width = Math.round(wordmarkHeight * (4.2));
    return (
      <span className={cn("inline-flex items-center", className)}>
        <Image
          src={WORDMARK}
          alt="AgePay"
          width={width}
          height={wordmarkHeight}
          className="object-contain object-left"
          priority
        />
      </span>
    );
  }

  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <BrandMark size={markSize} />
      <span
        className={cn(
          "font-display font-semibold tracking-tight text-white",
          textClassName,
        )}
      >
        Age<span className="text-accent">Pay</span>
      </span>
    </span>
  );
}

/** Large marketing wordmark */
export function BrandWordmark({
  className,
  height = 48,
}: {
  className?: string;
  height?: number;
}) {
  const width = Math.round(height * 4.2);
  return (
    <Image
      src={WORDMARK}
      alt="AgePay — AI agents for autonomous payments"
      width={width}
      height={height}
      className={cn("object-contain", className)}
      priority
    />
  );
}