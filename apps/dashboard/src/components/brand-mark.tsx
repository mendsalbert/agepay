import Image from "next/image";
import { cn } from "@/lib/utils";

/** Your uploaded assets — served verbatim from /public */
const MARK = "/assets/logo/singlelogo.png";
const WORDMARK = "/assets/logo/agentpaylogofull.png";
const MARK_W = 1316;
const MARK_H = 1195;
const WORD_W = 2172;
const WORD_H = 724;
const MARK_RATIO = MARK_W / MARK_H;
const WORD_RATIO = WORD_W / WORD_H;

export function BrandMark({
  className,
  size = 28,
}: {
  className?: string;
  size?: number;
}) {
  const height = size;
  const width = Math.round(size * MARK_RATIO);
  return (
    <Image
      src={MARK}
      alt=""
      width={width}
      height={height}
      unoptimized
      className={cn("mix-blend-screen shrink-0 object-contain", className)}
      style={{ height, width: "auto", maxHeight: height }}
      aria-hidden
      priority={size <= 56}
    />
  );
}

/** Compact header lockup — always the full AgePay wordmark image */
export function BrandLockup({
  className,
  markSize = 22,
  textClassName,
  useWordmarkImage = false,
  wordmarkHeight = 26,
}: {
  className?: string;
  /** @deprecated Used only when useWordmarkImage is false */
  markSize?: number;
  /** @deprecated Used only when useWordmarkImage is false */
  textClassName?: string;
  useWordmarkImage?: boolean;
  wordmarkHeight?: number;
}) {
  if (useWordmarkImage) {
    const height = wordmarkHeight;
    const width = Math.round(height * WORD_RATIO);
    return (
      <span className={cn("inline-flex items-center", className)}>
        <Image
          src={WORDMARK}
          alt="AgePay"
          width={width}
          height={height}
          unoptimized
          className="mix-blend-screen object-contain object-left"
          style={{ height, width: "auto", maxHeight: height }}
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
          "font-display text-[17px] font-semibold tracking-tight text-white",
          textClassName,
        )}
      >
        Age<span className="text-accent">Pay</span>
      </span>
    </span>
  );
}

/** Hero / large wordmark */
export function BrandWordmark({
  className,
  height = 48,
}: {
  className?: string;
  height?: number;
}) {
  const width = Math.round(height * WORD_RATIO);
  return (
    <Image
      src={WORDMARK}
      alt="AgePay"
      width={width}
      height={height}
      unoptimized
      className={cn("mix-blend-screen object-contain", className)}
      style={{ height, width: "auto", maxHeight: height }}
      priority
    />
  );
}