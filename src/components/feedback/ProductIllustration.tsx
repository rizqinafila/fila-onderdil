import {
  CircleDot,
  Cog,
  Droplets,
  Footprints,
  Gauge,
  Lightbulb,
  MoveHorizontal,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { resolveProductImage } from '../../lib/productImages';

/**
 * Foto/ilustrasi barang 1:1 latar putih konsisten (Blueprint 9.3).
 * Mengutamakan foto produk studio / foto unggahan admin, dengan fallback ikon Lucide
 * apabila gambar gagal dimuat atau tidak tersedia.
 */
export function ProductIllustration({
  fotoUrl,
  kodeBarang,
  kategoriId,
  alt,
  size = 'md',
}: {
  fotoUrl?: string;
  kodeBarang?: string;
  kategoriId?: string;
  alt: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const [imgError, setImgError] = useState(false);

  const resolvedUrl = resolveProductImage(fotoUrl, kodeBarang, kategoriId);

  useEffect(() => {
    setImgError(false);
  }, [resolvedUrl]);

  const sizeCls = {
    sm: 'h-12 w-12',
    md: 'h-20 w-20',
    lg: 'h-28 w-28',
  }[size];

  if (resolvedUrl && !imgError) {
    return (
      <div
        className={`${sizeCls} shrink-0 overflow-hidden rounded-xl border border-border bg-white flex items-center justify-center`}
      >
        <img
          src={resolvedUrl}
          alt={alt}
          loading="lazy"
          onError={() => setImgError(true)}
          className="h-full w-full object-contain bg-white p-1"
        />
      </div>
    );
  }

  const cat = fotoUrl?.replace('category:', '') ?? kategoriId ?? 'cat-lampu';
  const Icon =
    {
      'cat-ban': CircleDot,
      'cat-rantai': Cog,
      'cat-rem': ShieldAlert,
      'cat-setang': MoveHorizontal,
      'cat-sadel': Gauge,
      'cat-pedal': Footprints,
      'cat-lampu': Lightbulb,
      'cat-perkakas': Wrench,
      'cat-pelumas': Droplets,
    }[cat] ?? Cog;

  return (
    <div
      role="img"
      aria-label={alt}
      className={`${sizeCls} shrink-0 rounded-xl border border-border bg-white flex items-center justify-center text-primary-700`}
    >
      <Icon
        className={size === 'sm' ? 'h-6 w-6' : size === 'lg' ? 'h-12 w-12' : 'h-9 w-9'}
        aria-hidden="true"
      />
    </div>
  );
}
