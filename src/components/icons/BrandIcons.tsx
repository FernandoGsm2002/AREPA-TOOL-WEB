import type { SVGProps } from "react";

type BrandIconProps = SVGProps<SVGSVGElement> & { class?: string };

export function WhatsAppIcon({ className, class: astroClass, width = 24, height = 24, ...props }: BrandIconProps) {
  return (
    <svg {...props} width={width} height={height} viewBox="0 0 24 24" fill="currentColor" className={className ?? astroClass} aria-hidden="true">
      <path d="M12.04 2c-5.52 0-10 4.48-10 10 0 1.77.46 3.45 1.32 4.94L2 22l5.2-1.36A9.94 9.94 0 0 0 12.04 22c5.52 0 10-4.48 10-10s-4.48-10-10-10Zm0 18.13c-1.6 0-3.16-.43-4.52-1.24l-.32-.19-3.09.81.82-3-.2-.31a8.16 8.16 0 0 1-1.26-4.4c0-4.52 3.68-8.2 8.2-8.2 2.19 0 4.25.85 5.8 2.4a8.14 8.14 0 0 1 2.4 5.8c0 4.52-3.68 8.2-8.2 8.2h.37Zm4.49-6.14c-.25-.12-1.45-.72-1.67-.8-.22-.08-.39-.12-.55.12-.16.25-.63.8-.78.96-.14.16-.29.18-.54.06-.25-.12-1.04-.38-1.98-1.22-.73-.65-1.23-1.46-1.37-1.71-.14-.25-.02-.38.11-.5.11-.11.25-.29.37-.43.12-.14.16-.25.25-.41.08-.16.04-.31-.02-.43-.06-.12-.55-1.32-.75-1.81-.2-.48-.4-.41-.55-.42-.14-.01-.31-.01-.47-.01-.16 0-.43.06-.65.31-.22.25-.86.84-.86 2.04 0 1.2.88 2.36 1 2.52.12.16 1.73 2.64 4.2 3.7.59.25 1.05.4 1.41.52.59.19 1.13.16 1.55.1.47-.07 1.45-.59 1.66-1.16.2-.57.2-1.06.14-1.16-.06-.1-.22-.16-.47-.28Z" />
    </svg>
  );
}

export function TelegramIcon({ className, class: astroClass, width = 24, height = 24, ...props }: BrandIconProps) {
  return (
    <svg {...props} width={width} height={height} viewBox="0 0 24 24" fill="currentColor" className={className ?? astroClass} aria-hidden="true">
      <path d="M21.94 4.5c.26-1.1-.79-1.99-1.82-1.57L2.4 10.2c-1.13.46-1.1 2.06.04 2.47l4.4 1.57 1.7 5.5c.24.79 1.24.99 1.77.37l2.53-2.94 4.5 3.34c.85.63 2.07.17 2.28-.87L21.94 4.5ZM8.6 13.3l9.35-6.34c.24-.16.5.16.29.36l-7.72 7.4c-.28.27-.46.63-.51 1.02l-.29 2.28-1.12-4.72Z" />
    </svg>
  );
}

export function YouTubeIcon({ className, class: astroClass, width = 24, height = 24, ...props }: BrandIconProps) {
  return (
    <svg {...props} width={width} height={height} viewBox="0 0 24 24" fill="currentColor" className={className ?? astroClass} aria-hidden="true">
      <path d="M23.5 7.1a3 3 0 0 0-2.1-2.1C19.5 4.5 12 4.5 12 4.5S4.5 4.5 2.6 5A3 3 0 0 0 .5 7.1 31 31 0 0 0 0 12a31 31 0 0 0 .5 4.9A3 3 0 0 0 2.6 19c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-4.9ZM9.6 15.8V8.2L16 12l-6.4 3.8Z" />
    </svg>
  );
}

export function WindowsIcon({ className, class: astroClass, width = 24, height = 24, ...props }: BrandIconProps) {
  return (
    <svg {...props} width={width} height={height} viewBox="0 0 24 24" fill="currentColor" className={className ?? astroClass} aria-hidden="true">
      <path d="M3 5.5 10.4 4.4v7.2H3V5.5Zm8.4-1.24L21 3v8.6h-9.6V4.26ZM3 12.6h7.4v7.1L3 18.5v-5.9Zm8.4 0H21V21l-9.6-1.34v-7.06Z" />
    </svg>
  );
}
