export const PRODUCT_IMAGE_BY_CODE: Record<string, string> = {
  // Ban dan Ban Dalam (Foto studio .jpg)
  'BAN-001': '/images/products/ban-mtb.jpg',
  'BAN-002': '/images/products/ban-dalam-presta.jpg',
  'BAN-003': '/images/products/ban-dalam-schrader.jpg',
  'BAN-004': '/images/products/ban-road-700c.jpg',
  'BAN-005': '/images/products/ban-tanwall.jpg',
  'BAN-006': '/images/products/rim-tape-spokes.jpg',
  'BAN-007': '/images/products/ban-dalam-presta.jpg',
  'BAN-008': '/images/products/rim-tape-spokes.jpg',

  // Rantai dan Gir (Foto studio .jpg)
  'RNT-001': '/images/products/rantai-sepeda.jpg',
  'RNT-002': '/images/products/rantai-sepeda.jpg',
  'RNT-003': '/images/products/cassette-gir.jpg',
  'RNT-004': '/images/products/cassette-gir.jpg',
  'RNT-005': '/images/products/crank-rd-shifter.jpg',
  'RNT-006': '/images/products/crank-rd-shifter.jpg',
  'RNT-007': '/images/products/crank-rd-shifter.jpg',
  'RNT-008': '/images/products/crank-rd-shifter.jpg',

  // Rem (Foto studio .jpg)
  'REM-001': '/images/products/kampas-rem.jpg',
  'REM-002': '/images/products/kampas-rem.jpg',
  'REM-003': '/images/products/rotor-rem-hidrolik.jpg',
  'REM-004': '/images/products/kampas-rem.jpg',
  'REM-005': '/images/products/rotor-rem-hidrolik.jpg',
  'REM-006': '/images/products/rotor-rem-hidrolik.jpg',
  'REM-007': '/images/products/rotor-rem-hidrolik.jpg',

  // Setang dan Handle (Foto studio .jpg)
  'STG-001': '/images/products/handle-grip-setang.jpg',
  'STG-002': '/images/products/handle-grip-setang.jpg',
  'STG-003': '/images/products/handle-grip-setang.jpg',
  'STG-004': '/images/products/handle-grip-setang.jpg',
  'STG-005': '/images/products/bel-spion.jpg',
  'STG-006': '/images/products/bel-spion.jpg',

  // Sadel dan Seatpost (Ilustrasi studio .svg)
  'SDL-001': '/images/products/sadel-sepeda.svg',
  'SDL-002': '/images/products/sadel-sepeda.svg',
  'SDL-003': '/images/products/seatpost-clamp.svg',
  'SDL-004': '/images/products/seatpost-clamp.svg',
  'SDL-005': '/images/products/sadel-sepeda.svg',

  // Pedal (Ilustrasi studio .svg)
  'PDL-001': '/images/products/pedal-sepeda.svg',
  'PDL-002': '/images/products/pedal-sepeda.svg',
  'PDL-003': '/images/products/pedal-sepeda.svg',
  'PDL-004': '/images/products/pedal-sepeda.svg',

  // Lampu dan Aksesori (Foto studio .jpg + Ilustrasi studio .svg)
  'LMP-001': '/images/products/lampu-sepeda.jpg',
  'LMP-002': '/images/products/lampu-sepeda.jpg',
  'AKS-001': '/images/products/botol-gembok-tas.svg',
  'AKS-002': '/images/products/botol-gembok-tas.svg',
  'AKS-003': '/images/products/botol-gembok-tas.svg',
  'AKS-004': '/images/products/botol-gembok-tas.svg',
  'AKS-005': '/images/products/botol-gembok-tas.svg',
  'AKS-006': '/images/products/lampu-sepeda.jpg',
  'AKS-007': '/images/products/helm-sarung-tangan.svg',
  'AKS-008': '/images/products/helm-sarung-tangan.svg',

  // Perkakas (Ilustrasi studio .svg)
  'PRK-001': '/images/products/perkakas-pompa.svg',
  'PRK-002': '/images/products/perkakas-pompa.svg',
  'PRK-003': '/images/products/perkakas-pompa.svg',
  'PRK-004': '/images/products/perkakas-pompa.svg',
  'PRK-005': '/images/products/perkakas-pompa.svg',
  'PRK-006': '/images/products/perkakas-pompa.svg',
  'PRK-007': '/images/products/perkakas-pompa.svg',

  // Pelumas (Ilustrasi studio .svg)
  'PLM-001': '/images/products/pelumas-rantai.svg',
  'PLM-002': '/images/products/pelumas-rantai.svg',
  'PLM-003': '/images/products/pelumas-rantai.svg',
  'PLM-004': '/images/products/pelumas-rantai.svg',
  'PLM-005': '/images/products/pelumas-rantai.svg',
  'PLM-006': '/images/products/pelumas-rantai.svg',
};

export const CATEGORY_DEFAULT_IMAGE: Record<string, string> = {
  'cat-ban': '/images/products/ban-mtb.jpg',
  'cat-rantai': '/images/products/rantai-sepeda.jpg',
  'cat-rem': '/images/products/kampas-rem.jpg',
  'cat-setang': '/images/products/handle-grip-setang.jpg',
  'cat-sadel': '/images/products/sadel-sepeda.svg',
  'cat-pedal': '/images/products/pedal-sepeda.svg',
  'cat-lampu': '/images/products/lampu-sepeda.jpg',
  'cat-perkakas': '/images/products/perkakas-pompa.svg',
  'cat-pelumas': '/images/products/pelumas-rantai.svg',
};

export function resolveProductImage(
  fotoUrl?: string,
  kodeBarang?: string,
  kategoriId?: string,
): string | null {
  if (fotoUrl && !fotoUrl.startsWith('category:')) {
    return fotoUrl;
  }

  if (kodeBarang) {
    const byCode = PRODUCT_IMAGE_BY_CODE[kodeBarang.trim().toUpperCase()];
    if (byCode) return byCode;
  }

  const catKey = kategoriId || (fotoUrl?.startsWith('category:') ? fotoUrl.replace('category:', '') : '');
  if (catKey && CATEGORY_DEFAULT_IMAGE[catKey]) {
    return CATEGORY_DEFAULT_IMAGE[catKey];
  }

  return null;
}
