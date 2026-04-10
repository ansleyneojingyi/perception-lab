"use client";

interface BorderBeamProps {
  className?: string;
  size?: number;
  duration?: number;
  delay?: number;
}

export function BorderBeam({ className = "", size = 200, duration = 8, delay = 0 }: BorderBeamProps) {
  return (
    <div className={`absolute inset-0 overflow-hidden rounded-[inherit] pointer-events-none ${className}`}>
      <div
        className="absolute inset-0"
        style={{
          background: `conic-gradient(from 0deg, transparent, transparent 60%, rgba(232, 99, 74, 0.3), transparent 80%, transparent)`,
          animation: `spin ${duration}s linear infinite`,
          animationDelay: `${delay}s`,
          width: `${size}%`,
          height: `${size}%`,
          top: `${-(size - 100) / 2}%`,
          left: `${-(size - 100) / 2}%`,
        }}
      />
      <style jsx>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
